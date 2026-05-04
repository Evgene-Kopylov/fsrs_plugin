/**
 * Рендерер блока fsrs-heatmap.
 *
 * НЕ содержит логики. Все вычисления и строки — в Rust (get_heatmap_data).
 * TS только создаёт DOM-элементы и вставляет готовые значения из JSON.
 */

import { MarkdownRenderChild } from "obsidian";
import type FsrsPlugin from "../main";
import type { HeatmapData } from "../utils/fsrs/fsrs-cache";
import { i18n } from "../utils/i18n";
import { verboseLog } from "../utils/logger";

// ---------------------------------------------------------------------------
// Константы отрисовки (только вёрстка)
// ---------------------------------------------------------------------------

const DEFAULT_WEEKS = 53;

const RATING_LABELS: Record<number, string> = {
    0: "Again",
    1: "Hard",
    2: "Good",
    3: "Easy",
};

// ---------------------------------------------------------------------------
// FsrsHeatmapRenderer
// ---------------------------------------------------------------------------

export class FsrsHeatmapRenderer extends MarkdownRenderChild {
    private isRendering = false;
    private tooltipEl: HTMLElement | null = null;

    constructor(
        private plugin: FsrsPlugin,
        private container: HTMLElement,
        _source: string,
    ) {
        super(container);
    }

    onload(): void {
        super.onload();
        this.showLoading();
        this.plugin.registerFsrsTableRenderer(this);
        void this.refresh();
    }

    onunload() {
        this.plugin.unregisterFsrsTableRenderer(this);
        this.hideTooltip();
        super.onunload();
    }

    async refresh(): Promise<void> {
        if (!this.plugin.isWasmReady()) {
            this.plugin.onWasmReady(() => void this.refresh());
            return;
        }
        await this.plugin.ensureCacheScanned();
        await this.renderContent();
    }

    // -------------------------------------------------------------------
    // Рендеринг (только DOM из готовых данных)
    // -------------------------------------------------------------------

    private async renderContent() {
        if (this.isRendering) return;
        this.isRendering = true;
        const t0 = performance.now();

        try {
            if (!this.plugin.isWasmReady()) {
                this.showLoading();
                return;
            }
            await this.plugin.ensureCacheScanned();

            const data = this.plugin.cache.getHeatmapData(
                new Date(),
                DEFAULT_WEEKS,
                i18n.getLocale(),
            );

            if (data.error) {
                this.renderError(data.error);
                return;
            }

            this.container.empty();
            this.renderGrid(data);
            // Скролл к правому краю — последние обновления на виду
            const block = this.container.closest<HTMLElement>(
                ".block-language-fsrs-heatmap",
            );
            if (block) block.scrollLeft = block.scrollWidth;
        } catch (e) {
            this.renderError(String(e));
        } finally {
            verboseLog(
                `⏱️ Heatmap: ${((performance.now() - t0) / 1000).toFixed(2)} с`,
            );
            this.isRendering = false;
        }
    }

    /** Создаёт всю DOM-сетку из готовых данных */
    private renderGrid(d: HeatmapData) {
        const wrap = this.container.createDiv({ cls: "fsrs-heatmap-wrapper" });

        // Заголовок
        wrap.createDiv({ cls: "fsrs-heatmap-header", text: d.title });

        const grid = wrap.createDiv({ cls: "fsrs-heatmap-grid" });

        // Строка месяцев: 28px spacer + 53 недели × 15px
        const monthRow = grid.createDiv({ cls: "fsrs-heatmap-months" });
        monthRow.createDiv({ cls: "fsrs-heatmap-month-spacer" });

        // Карта: неделя → название месяца
        const monthMap = new Map<number, string>();
        for (const mp of d.month_positions) {
            monthMap.set(mp.week, d.month_names[mp.month] ?? "");
        }

        for (let w = 0; w < d.weeks; w++) {
            const lbl = monthRow.createDiv({ cls: "fsrs-heatmap-month-label" });
            lbl.setText(monthMap.get(w) ?? "");
        }

        // Тело: дни недели + ячейки
        const body = grid.createDiv({ cls: "fsrs-heatmap-body" });

        // Колонка дней недели
        const dayCol = body.createDiv({ cls: "fsrs-heatmap-days" });
        for (const label of d.day_labels) {
            const dl = dayCol.createDiv({ cls: "fsrs-heatmap-day-label" });
            if (label) dl.setText(label);
        }

        // Ячейки
        const cells = body.createDiv({ cls: "fsrs-heatmap-cells" });
        for (let w = 0; w < d.weeks; w++) {
            const weekCol = cells.createDiv({ cls: "fsrs-heatmap-week" });
            for (let day = 0; day < 7; day++) {
                const idx = w * 7 + day;
                const cell = d.cells[idx];
                if (!cell) continue;

                const cls = [
                    "fsrs-heatmap-cell",
                    `fsrs-heatmap-level-${cell.level}`,
                ];
                if (cell.border_top) cls.push("fsrs-heatmap-bt");
                if (cell.border_bottom) cls.push("fsrs-heatmap-bb");
                if (cell.border_left) cls.push("fsrs-heatmap-bl");
                if (cell.border_right) cls.push("fsrs-heatmap-br");
                if (cell.future) cls.push("fsrs-heatmap-future");

                const el = weekCol.createDiv({ cls: cls.join(" ") });

                el.addEventListener("mouseenter", () =>
                    this.showTooltip(el, cell.tooltip, cell.reviews),
                );
                el.addEventListener("mouseleave", () => this.hideTooltip());
            }
        }
    }

    // -------------------------------------------------------------------
    // Тултип
    // -------------------------------------------------------------------

    private showTooltip(
        anchor: HTMLElement,
        header: string,
        reviews: Array<{ file: string; rating: number }>,
    ) {
        this.hideTooltip();
        const tip = document.createElement("div");
        tip.className = "fsrs-heatmap-tooltip";

        // Заголовок
        tip.createDiv({ cls: "fsrs-heatmap-tip-header", text: header });

        // Список повторений с цветными оценками
        for (const r of reviews) {
            const row = tip.createDiv({ cls: "fsrs-heatmap-tip-row" });
            row.createSpan({ text: r.file, cls: "fsrs-heatmap-tip-file" });
            row.createSpan({
                text: RATING_LABELS[r.rating] ?? "?",
                cls: `fsrs-heatmap-tip-rating fsrs-heatmap-tip-r${r.rating}`,
            });
        }

        document.body.appendChild(tip);
        this.tooltipEl = tip;

        const ar = anchor.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        tip.style.position = "fixed";
        tip.style.top = `${Math.max(4, ar.top - tr.height - 8)}px`;
        tip.style.left = `${Math.max(4, ar.left + ar.width / 2 - tr.width / 2)}px`;
    }

    private hideTooltip() {
        if (this.tooltipEl) {
            this.tooltipEl.remove();
            this.tooltipEl = null;
        }
    }

    // -------------------------------------------------------------------
    // Состояния
    // -------------------------------------------------------------------

    private showLoading() {
        this.container.empty();
        this.container
            .createDiv({ cls: "fsrs-heatmap-loading" })
            .createEl("small", {
                text: i18n.t("table.loading"),
            });
    }

    private renderError(msg: string) {
        this.container.empty();
        this.container.addClass("fsrs-heatmap-error");
        this.container.createEl("pre", {
            text: msg,
            cls: "fsrs-heatmap-error-text",
        });
    }
}
