// Модуль сканирования кэша: начальное наполнение и инкрементальные обновления

import { TFile } from "obsidian";
import type FsrsPlugin from "./main";
import type { ReviewSession, CardData } from "./interfaces/fsrs";
import type { CacheCardInput } from "./utils/fsrs/fsrs-cache";
import {
    shouldIgnoreFileWithSettings,
    extractFrontmatter,
    parseCardDataFromFrontmatter,
    computeCardState,
} from "./utils/fsrs";
import { collectTags } from "./tags";
import { verboseLog } from "./utils/logger";

/**
 * Извлекает и нормализует массив ReviewSession из frontmatter объекта metadataCache.
 * Obsidian может хранить даты как строки или как объекты Date.
 */
export function parseReviewsFromCache(rawReviews: unknown[]): ReviewSession[] {
    const reviews: ReviewSession[] = [];
    for (const session of rawReviews) {
        if (!session || typeof session !== "object") continue;
        const s = session as Record<string, unknown>;
        let date: string;
        if (typeof s.date === "string") {
            date = s.date;
        } else if (s.date instanceof Date) {
            date = s.date.toISOString();
        } else {
            continue;
        }
        const rating =
            typeof s.rating === "number" && s.rating >= 0 && s.rating <= 3
                ? s.rating
                : undefined;
        if (rating === undefined) continue;
        reviews.push({ date, rating });
    }
    return reviews;
}

/**
 * Начальное сканирование хранилища: обходит все .md файлы,
 * извлекает FSRS-карточки через metadataCache и отправляет в WASM-кэш.
 */
export async function performCacheScanAsync(
    plugin: FsrsPlugin,
    onProgress?: (current: number, total: number) => void,
): Promise<void> {
    verboseLog("🔍 Начинаю сканирование хранилища...");
    const start = performance.now();
    const files = plugin.app.vault.getMarkdownFiles();

    let filteredCount = 0;
    let noFrontmatterCount = 0;
    let skippedCount = 0;

    const CHUNK_SIZE = 500;
    const batch: CacheCardInput[] = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;
        if (
            shouldIgnoreFileWithSettings(
                file.path,
                plugin.settings,
                plugin.app.vault.configDir,
            )
        ) {
            filteredCount++;
            continue;
        }
        try {
            const fileCache = plugin.app.metadataCache.getFileCache(file);
            if (!fileCache?.frontmatter) {
                noFrontmatterCount++;
                continue;
            }
            const cachedFrontmatter = fileCache.frontmatter as Record<
                string,
                unknown
            >;
            if (!cachedFrontmatter.reviews) {
                skippedCount++;
                continue;
            }

            const rawReviews = cachedFrontmatter.reviews;
            if (!Array.isArray(rawReviews)) {
                skippedCount++;
                continue;
            }

            const reviews = parseReviewsFromCache(rawReviews);

            const card: CardData = {
                reviews,
                filePath: file.path,
                retired: cachedFrontmatter.fsrs_retired === true,
                tags: collectTags(fileCache?.tags, cachedFrontmatter.tags),
            };
            const state = computeCardState(card, plugin.settings);
            batch.push({
                filePath: file.path,
                card,
                state,
            });
        } catch {
            skippedCount++;
        }

        if (batch.length >= CHUNK_SIZE) {
            const result = plugin.cache.addOrUpdateCards(batch);
            if (result.errors.length > 0) {
                verboseLog(
                    `Ошибки при добавлении карточек: ${result.errors.join(", ")}`,
                );
            }
            batch.length = 0;
            onProgress?.(i + 1, files.length);

            await new Promise<void>((resolve) =>
                activeWindow.setTimeout(resolve, 0),
            );
        }
    }

    if (batch.length > 0) {
        const result = plugin.cache.addOrUpdateCards(batch);
        if (result.errors.length > 0) {
            verboseLog(
                `Ошибки при добавлении карточек: ${result.errors.join(", ")}`,
            );
        }
    }

    onProgress?.(files.length, files.length);

    const fsrsCount = plugin.cache.size();
    verboseLog(`🗃️ Всего файлов .md: ${files.length}`);
    verboseLog(`➖ Отфильтровано (игнор-список): ${filteredCount}`);
    verboseLog(`➖ Без frontmatter: ${noFrontmatterCount}`);
    verboseLog(`➖ С frontmatter, без FSRS-полей: ${skippedCount}`);
    verboseLog(`📄 Найдено карточек FSRS: ${fsrsCount}`);
    const elapsed = (performance.now() - start) / 1000;
    verboseLog(`⏱️ Сканирование всего хранилища: ${elapsed.toFixed(2)} с`);
}

/**
 * Сканирует одну карточку по пути файла.
 */
export async function scanSingleCard(
    plugin: FsrsPlugin,
    filePath: string,
): Promise<void> {
    if (
        shouldIgnoreFileWithSettings(
            filePath,
            plugin.settings,
            plugin.app.vault.configDir,
        )
    ) {
        plugin.cache.removeCard(filePath);
        plugin.notifyFsrsTableRenderers();
        return;
    }

    try {
        const file = plugin.app.vault.getAbstractFileByPath(filePath);
        if (!file || !(file instanceof TFile)) return;

        const content = await plugin.app.vault.read(file);
        const frontmatter = extractFrontmatter(content);
        if (!frontmatter) {
            plugin.cache.removeCard(filePath);
            plugin.notifyFsrsTableRenderers();
            return;
        }

        const parseResult = parseCardDataFromFrontmatter(
            frontmatter,
            filePath,
        );
        if (parseResult.success && parseResult.card) {
            const fc = plugin.app.metadataCache.getFileCache(file);
            parseResult.card.tags = collectTags(fc?.tags, parseResult.card.tags);
            const state = computeCardState(parseResult.card, plugin.settings);
            plugin.cache.addOrUpdateCards([
                { filePath, card: parseResult.card, state },
            ]);
            plugin.notifyFsrsTableRenderers();
        } else {
            plugin.cache.removeCard(filePath);
            plugin.notifyFsrsTableRenderers();
        }
    } catch (error) {
        console.warn(
            `Ошибка при сканировании карточки ${filePath}:`,
            error,
        );
        plugin.cache.removeCard(filePath);
        plugin.notifyFsrsTableRenderers();
    }
}

/**
 * Планирует сканирование одной карточки с дебаунсом.
 */
export function scheduleCardScan(plugin: FsrsPlugin, filePath: string): void {
    if (plugin.pendingScans.has(filePath)) return;
    plugin.pendingScans.add(filePath);

    queueMicrotask(() => {
        plugin.pendingScans.delete(filePath);
        void scanSingleCard(plugin, filePath);
    });
}
