// Парсеры для работы с YAML и FSRS данными

import type {
    CardData,
    ReviewSession,
    ParseResult,
} from "../../interfaces/fsrs";
import { extract_fsrs_from_frontmatter_wrapped } from "../../../wasm-lib/pkg/wasm_lib.js";

/**
 * Парсит frontmatter файла и извлекает карточку в новом формате
 */
export function parseCardDataFromFrontmatter(
    frontmatter: string,
    filePath: string,
): ParseResult {
    try {
        // WASM ожидает полный frontmatter с ---, поэтому оборачиваем
        const wrappedFrontmatter = `---\n${frontmatter}\n---`;

        const cardJson =
            extract_fsrs_from_frontmatter_wrapped(wrappedFrontmatter);

        // Проверяем результат WASM перед парсингом JSON
        if (cardJson === "null" || !cardJson) {
            return {
                success: false,
                card: null,
                error: "WASM parsing failed - broken card",
            };
        }

        // Тип данных, возвращаемых WASM
        interface WasmCardData {
            reviews: Array<{
                date: string;
                rating: number;
            }>;
            retired?: boolean;
            tags?: string[];
        }

        // Парсим JSON результат из WASM
        const parsedCard = JSON.parse(cardJson) as WasmCardData;

        if (
            !parsedCard ||
            !parsedCard.reviews ||
            !Array.isArray(parsedCard.reviews)
        ) {
            console.warn(
                `FSRS card in ${filePath} has invalid reviews field. Ignoring card.`,
            );
            return {
                success: false,
                card: null,
                error: "reviews array is missing or invalid",
            };
        }

        // Собираем сессии (уже валидированы в Rust)
        const reviews: ReviewSession[] = [];
        for (const session of parsedCard.reviews) {
            // Базовая проверка на наличие полей (на всякий случай)
            if (!session || typeof session !== "object") {
                console.warn(`Invalid session object in ${filePath}, skipping`);
                continue;
            }
            if (
                !session.date ||
                typeof session.date !== "string" ||
                typeof session.rating !== "number" ||
                session.rating < 0 ||
                session.rating > 3
            ) {
                console.warn(
                    `Missing or invalid fields in session for ${filePath}, skipping`,
                );
                continue;
            }
            reviews.push({
                date: session.date,
                rating: session.rating,
            });
        }

        // Если после фильтрации нет сессий, но файл содержит reviews поле,
        // считаем это успехом с пустым массивом сессий (карточка без повторений)
        const card: CardData = {
            reviews,
            filePath,
            retired: parsedCard.retired,
            tags: parsedCard.tags,
        };

        return {
            success: true,
            card,
            error: undefined,
        };
    } catch (error) {
        console.warn(
            `Ошибка при парсинге FSRS полей из файла ${filePath}:`,
            error,
        );
        return {
            success: false,
            card: null,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}
