import { Modal, App } from "obsidian";
import { showNotice } from "../utils/notice";
import { i18n } from "../utils/i18n";
import {
    parseCardDataFromFrontmatter,
    extractFrontmatter,
    formatLocalDate,
} from "../utils/fsrs-helper";
import { formatDateTime } from "../utils/date-format";
import type {
    CardData,
    ComputedCardState,
    RatingKey,
    HistoricalState,
} from "../interfaces/fsrs";
import { numberToRating, RATING_KEYS } from "../interfaces/fsrs";
import type MyPlugin from "../main";
import { deleteLastReview } from "../commands/review/delete-last-review";
import { computeCardState, computeCardHistory } from "../utils/fsrs/wasm-state";

/**
 * Модальное окно для просмотра истории повторений карточки FSRS
 * Отображает таблицу с историей повторений и статистику
 */
export class ReviewHistoryModal extends Modal {
    private card: CardData | null = null;
    private currentState: ComputedCardState | null = null;
    private historyStates: HistoricalState[] = [];
    private filePath: string;
    private deleteCooldownUntil = 0;

    /**
     * Создает модальное окно для просмотра истории повторений
     * @param app - Экземпляр приложения Obsidian
     * @param filePath - Путь к файлу карточки
     */
    constructor(
        app: App,
        private plugin: MyPlugin,
        filePath: string,
    ) {
        super(app);
        this.filePath = filePath;
    }

    /**
     * Показывает модальное окно с историей повторений
     * @returns Promise<void>
     */
    async show(): Promise<void> {
        // Загружаем данные карточки
        await this.loadCardData();
        if (!this.card) {
            showNotice("notices.card_load_error");
            return;
        }

        this.open();
    }

    /**
     * Загружает данные карточки из файла
     */
    private async loadCardData(): Promise<void> {
        try {
            const file = this.app.vault.getFileByPath(this.filePath);
            if (!file) {
                showNotice("notices.file_not_found", { path: this.filePath });
                return;
            }

            const content = await this.app.vault.read(file);
            const frontmatter = extractFrontmatter(content);

            if (!frontmatter) {
                showNotice("notices.no_frontmatter");
                return;
            }

            const parseResult = parseCardDataFromFrontmatter(
                frontmatter,
                this.filePath,
            );

            if (!parseResult.success || !parseResult.card) {
                showNotice("notices.not_fsrs_card");
                return;
            }

            this.card = parseResult.card;
            this.currentState = computeCardState(
                this.card,
                this.plugin.settings,
                new Date(),
            );

            // Вычисляем историю состояний через WASM
            if (this.card.reviews.length > 0) {
                this.historyStates = computeCardHistory(
                    this.card,
                    this.plugin.settings,
                    new Date(),
                );
            } else {
                this.historyStates = [];
            }
        } catch (error) {
            console.error("Ошибка при загрузке данных карточки:", error);
            showNotice("notices.card_load_error");
        }
    }

    /**
     * Вызывается при открытии модального окна
     */
    onOpen(): void {
        const { contentEl, modalEl } = this;

        // Настраиваем размер модального окна
        modalEl.classList.add("fsrs-history-modal");

        contentEl.empty();

        if (!this.card) {
            contentEl.createEl("p", {
                text: i18n.t("history.error_load"),
            });
            return;
        }

        // Заголовок с именем файла
        const fileName = this.filePath.split("/").pop() || this.filePath;
        contentEl.createEl("h2", {
            text: i18n.t("history.title", { file: fileName }),
            cls: "fsrs-history-title",
        });

        // Плиточки истории повторений
        if (this.card.reviews.length > 0) {
            const pillsRow = contentEl.createDiv({
                cls: "fsrs-review-pills",
            });
            for (let i = 0; i < this.card.reviews.length; i++) {
                const rev = this.card.reviews[i]!;
                const key = numberToRating(rev.rating);
                const color =
                    this.plugin.settings.customButtonColors?.[key]?.trim() ||
                    `var(--fsrs-color-${key})`;
                const label =
                    this.plugin.settings.customButtonLabels?.[key]?.trim() ||
                    i18n.t(`review.buttons.${key}`).replace(/ \(\d\)$/, "");

                const pill = pillsRow.createDiv({
                    cls: "fsrs-review-pill",
                });
                pill.setAttr("data-review-index", String(i));
                pill.style.backgroundColor = color;

                const tip = pill.createDiv({ cls: "fsrs-review-pill-tip" });
                tip.createSpan({ text: rev.date.substring(0, 10) });
                tip.createSpan({ text: " " });
                tip.createSpan({
                    text: label,
                    cls: `fsrs-heatmap-tip-rating fsrs-heatmap-tip-r${rev.rating}`,
                });
            }
        }

        // Таблица с историей повторений
        this.renderHistoryTable(contentEl);

        // Статистика
        this.renderStatistics(contentEl);

        // Подсветка: плиточка ↔ строка таблицы
        const pills = contentEl.querySelectorAll<HTMLElement>(
            ".fsrs-review-pill[data-review-index]",
        );
        for (const pill of Array.from(pills)) {
            const idx = pill.getAttr("data-review-index");
            if (!idx) continue;
            const row = contentEl.querySelector<HTMLTableRowElement>(
                `tr[data-review-index="${idx}"]`,
            );
            if (!row) continue;
            pill.onmouseenter = () =>
                row.addClass("fsrs-history-row-highlight");
            pill.onmouseleave = () =>
                row.removeClass("fsrs-history-row-highlight");
            pill.onclick = () =>
                row.scrollIntoView({ behavior: "smooth", block: "center" });
            row.onmouseenter = () =>
                pill.addClass("fsrs-review-pill-highlight");
            row.onmouseleave = () =>
                pill.removeClass("fsrs-review-pill-highlight");
        }
    }

    /**
     * Рендерит таблицу с историей повторений
     */
    private renderHistoryTable(container: HTMLElement): void {
        if (this.historyStates.length === 0 && !this.currentState) {
            const emptyMessage = container.createEl("p", {
                cls: "fsrs-history-empty",
            });
            emptyMessage.textContent = i18n.t("history.empty");
            return;
        }

        // Создаем контейнер для таблицы с прокруткой
        const tableContainer = container.createDiv({
            cls: "fsrs-history-table-container",
        });

        // Создаем таблицу
        const table = tableContainer.createEl("table", {
            cls: "fsrs-history-table",
        });

        // Заголовок таблицы
        const thead = table.createEl("thead");
        const headerRow = thead.insertRow();
        headerRow.insertCell().textContent = i18n.t("history.table.number");
        headerRow.insertCell().textContent = i18n.t("history.table.datetime");
        headerRow.insertCell().textContent = i18n.t("history.table.rating");
        headerRow.insertCell().textContent = i18n.t("history.table.difficulty");
        headerRow.insertCell().textContent = i18n.t("history.table.stability");
        headerRow.insertCell().textContent = i18n.t(
            "history.table.retrievability",
        );
        headerRow.insertCell().textContent = i18n.t(
            "history.table.days_since_last",
        );
        headerRow.insertCell().textContent = i18n.t("history.table.actions");

        // Тело таблицы
        const tbody = table.createEl("tbody");

        // Текущее состояние карточки — верхняя строка таблицы
        if (this.currentState) {
            const currentRow = tbody.insertRow();
            currentRow.addClass("fsrs-history-current-row");
            currentRow.insertCell().textContent = "•";
            currentRow.insertCell().textContent = i18n.t("history.table.now");
            currentRow.insertCell().textContent = "-";
            currentRow.insertCell().textContent =
                this.currentState.difficulty.toFixed(1);
            currentRow.insertCell().textContent =
                this.currentState.stability.toFixed(1);
            currentRow.insertCell().textContent = `${(this.currentState.retrievability * 100).toFixed(1)}%`;
            currentRow.insertCell().textContent =
                this.currentState.elapsed_days > 0
                    ? this.currentState.elapsed_days.toString()
                    : "-";
            currentRow.insertCell();
        }

        // Сортируем состояния по дате (сначала самые новые)
        const sortedStates = [...this.historyStates].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );

        // Заполняем таблицу данными
        for (let i = 0; i < sortedStates.length; i++) {
            const state = sortedStates[i]!;
            const row = tbody.insertRow();

            // Индекс в исходном массиве reviews (для связи с плиточками)
            const reviewIdx =
                this.card?.reviews.findIndex((r) => r.date === state.date) ??
                -1;
            if (reviewIdx >= 0)
                row.setAttr("data-review-index", String(reviewIdx));

            // Номер повторения (обратный порядок)
            row.insertCell().textContent = (sortedStates.length - i).toString();

            // Дата и время
            const dateCell = row.insertCell();
            try {
                const date = new Date(state.date);
                dateCell.textContent = formatDateTime(this.app, date);
            } catch {
                dateCell.textContent = state.date;
            }

            // Оценка с переводом
            const ratingCell = row.insertCell();
            if (state.rating !== null && state.rating !== undefined) {
                ratingCell.appendChild(
                    this.createRatingBadge(numberToRating(state.rating)),
                );
            } else {
                ratingCell.textContent = "-";
            }

            // Сложность D (округленная)
            const difficultyCell = row.insertCell();
            difficultyCell.textContent = state.difficulty.toFixed(1);

            // Стабильность S (округленная)
            const stabilityCell = row.insertCell();
            stabilityCell.textContent = state.stability.toFixed(1);

            // Извлекаемость R (перед ответом) — значение в процентах
            const retrievabilityCell = row.insertCell();
            if (
                state.retrievability_before !== null &&
                state.retrievability_before !== undefined
            ) {
                const rVal = state.retrievability_before;
                retrievabilityCell.textContent =
                    rVal > 0 ? (rVal * 100).toFixed(1) + "%" : "-";
            } else {
                retrievabilityCell.textContent = "-";
            }

            // Дней с предыдущего повторения (из HistoricalState)
            const intervalCell = row.insertCell();
            intervalCell.textContent =
                state.elapsed_days > 0 ? state.elapsed_days.toString() : "-";

            // Кнопка удаления — только для последнего повторения (первая строка)
            const actionsCell = row.insertCell();
            if (i === 0 && this.card) {
                const deleteBtn = actionsCell.createEl("button", {
                    cls: "fsrs-history-delete-btn",
                    text: "✕",
                });
                deleteBtn.setAttribute(
                    "aria-label",
                    i18n.t("history.delete_aria"),
                );
                // Блокируем кнопку, если ещё не прошло 3 секунды после удаления
                const now = Date.now();
                if (now < this.deleteCooldownUntil) {
                    deleteBtn.disabled = true;
                    const remaining = this.deleteCooldownUntil - now;
                    window.setTimeout(() => {
                        deleteBtn.disabled = false;
                    }, remaining);
                }

                deleteBtn.addEventListener("click", () => {
                    deleteBtn.disabled = true;

                    void deleteLastReview(
                        this.app,
                        this.plugin,
                        this.filePath,
                    ).then((success) => {
                        if (success) {
                            this.deleteCooldownUntil = Date.now() + 3000;
                            // Перезагружаем данные и обновляем содержимое модального окна
                            void this.loadCardData().then(() => {
                                this.onOpen();
                            });
                        } else {
                            // При ошибке разблокируем кнопку
                            deleteBtn.disabled = false;
                        }
                    });
                });
            } else {
                actionsCell.textContent = "";
            }
        }
    }

    /**
     * Рендерит статистику по истории повторений
     */
    private renderStatistics(container: HTMLElement): void {
        if (!this.card) return;

        const statsContainer = container.createDiv({
            cls: "fsrs-history-statistics",
        });

        statsContainer.createEl("h3", {
            text: i18n.t("history.statistics.heading"),
        });

        const statsList = statsContainer.createEl("ul", {
            cls: "fsrs-history-stats-list",
        });

        // Общее количество повторений
        const totalItem = statsList.createEl("li");
        totalItem.textContent = i18n.t("history.statistics.total_reviews", {
            count: this.card.reviews.length,
        });

        // Первое повторение
        if (this.card.reviews.length > 0) {
            const firstReview = this.card.reviews.reduce((earliest, current) =>
                new Date(current.date) < new Date(earliest.date)
                    ? current
                    : earliest,
            );

            const firstItem = statsList.createEl("li");
            try {
                const date = new Date(firstReview.date);
                firstItem.textContent = i18n.t(
                    "history.statistics.first_review",
                    { date: formatLocalDate(date, this.app) },
                );
            } catch {
                firstItem.textContent = i18n.t(
                    "history.statistics.first_review",
                    { date: firstReview.date },
                );
            }
        }

        // Последнее повторение
        if (this.card.reviews.length > 0) {
            const lastReview = this.card.reviews.reduce((latest, current) =>
                new Date(current.date) > new Date(latest.date)
                    ? current
                    : latest,
            );

            const lastItem = statsList.createEl("li");
            try {
                const date = new Date(lastReview.date);
                lastItem.textContent = i18n.t(
                    "history.statistics.last_review",
                    { date: formatLocalDate(date, this.app) },
                );
            } catch {
                lastItem.textContent = i18n.t(
                    "history.statistics.last_review",
                    { date: lastReview.date },
                );
            }
        }
    }

    /** Создаёт цветной квадратик оценки (без текста) */
    private createRatingBadge(rating: RatingKey): HTMLSpanElement {
        const idx = RATING_KEYS.indexOf(rating);
        return createSpan({
            cls: `fsrs-history-rating-square fsrs-heatmap-tip-r${idx}`,
        });
    }

    onClose(): void {
        const { contentEl } = this;
        contentEl.empty();
    }
}

/**
 * Показывает историю повторений для текущей карточки
 */
export async function showReviewHistoryForCurrentFile(
    plugin: MyPlugin,
): Promise<void> {
    try {
        const activeFile = plugin.app.workspace.getActiveFile();
        if (!activeFile) {
            showNotice("notices.no_active_file");
            return;
        }

        const modal = new ReviewHistoryModal(
            plugin.app,
            plugin,
            activeFile.path,
        );
        await modal.show();
    } catch (error) {
        console.error("Ошибка при открытии истории повторений:", error);
        showNotice("notices.review_history_error");
    }
}
