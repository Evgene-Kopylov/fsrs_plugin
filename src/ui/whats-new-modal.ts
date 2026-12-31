import { App, Component, MarkdownRenderer, Modal } from "obsidian";
import { i18n } from "../utils/i18n";
import { whatsNewVersionTitle } from "../whats-new";

/**
 * Модальное окно с обзором обновления текущей версии плагина
 */
export class WhatsNewModal extends Modal {
    constructor(
        app: App,
        private version: string,
        private content: string,
    ) {
        super(app);
    }

    onOpen(): void {
        const { contentEl, modalEl } = this;
        modalEl.classList.add("fsrs-whats-new-modal");
        contentEl.empty();

        contentEl.createEl("h1", {
            text: i18n.t("whats_new.heading"),
            cls: "fsrs-whats-new-title",
        });
        contentEl.createDiv({
            text: i18n.t("whats_new.description"),
            cls: "fsrs-whats-new-description",
        });
        contentEl.createEl("h2", {
            text: whatsNewVersionTitle(this.version),
            cls: "fsrs-whats-new-version",
        });

        const contentContainer = contentEl.createDiv({
            cls: "fsrs-whats-new-content",
        });
        // Modal уже является Component в runtime, но типы не экспортируют
        // методы Component наружу, поэтому кастуем через unknown
        void MarkdownRenderer.render(
            this.app,
            this.content,
            contentContainer,
            "",
            this as unknown as Component,
        );

        const footer = contentEl.createDiv({ cls: "fsrs-whats-new-footer" });
        const closeButton = footer.createEl("button", {
            text: i18n.t("whats_new.close"),
            cls: "mod-cta",
        });
        closeButton.addEventListener("click", () => this.close());
    }

    onClose(): void {
        this.contentEl.empty();
    }
}
