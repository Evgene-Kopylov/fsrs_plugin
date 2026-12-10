import { Setting } from "obsidian";
import type MyPlugin from "../../main";
import { i18n } from "../../utils/i18n";
import { DEFAULT_SETTINGS } from "../types";
import {
    MAX_REVIEW_INTERVAL_MINUTES,
    MIN_REVIEW_INTERVAL_MINUTES,
} from "../../constants";

/**
 * Рендерит группу параметров алгоритма FSRS.
 * Включает настройки: request_retention, maximum_interval.
 */
export function renderFsrsParameters(
    containerEl: HTMLElement,
    plugin: MyPlugin,
): void {
    // Заголовок раздела FSRS
    new Setting(containerEl)
        .setName(i18n.t("settings.fsrs_algorithm.heading"))
        .setHeading();

    // Параметр request_retention
    const requestRetentionSetting = new Setting(containerEl)
        .setName(i18n.t("settings.fsrs_algorithm.request_retention.name"))
        .setDesc(i18n.t("settings.fsrs_algorithm.request_retention.desc"));

    let requestRetentionSlider: import("obsidian").SliderComponent;
    requestRetentionSetting.addSlider((slider) => {
        requestRetentionSlider = slider;
        slider
            .setLimits(0.5, 1.0, 0.001)
            .setValue(plugin.settings.parameters.request_retention)
            .setDynamicTooltip()
            .onChange(async (value) => {
                plugin.settings.parameters.request_retention = value;
                await plugin.saveSettings();
            });
    });

    requestRetentionSetting.addExtraButton((btn) => {
        btn.setIcon("reset")
            .setTooltip("Сбросить")
            .onClick(async () => {
                plugin.settings.parameters.request_retention =
                    DEFAULT_SETTINGS.parameters.request_retention;
                requestRetentionSlider.setValue(
                    DEFAULT_SETTINGS.parameters.request_retention,
                );
                await plugin.saveSettings();
            });
    });

    // Параметр maximum_interval
    const maxIntervalSetting = new Setting(containerEl)
        .setName(i18n.t("settings.fsrs_algorithm.maximum_interval.name"))
        .setDesc(i18n.t("settings.fsrs_algorithm.maximum_interval.desc"));

    let maxIntervalText: import("obsidian").TextComponent;
    maxIntervalSetting.addText((text) => {
        maxIntervalText = text;
        text.setPlaceholder("36500")
            .setValue(plugin.settings.parameters.maximum_interval.toString())
            .onChange(async (value) => {
                const num = parseInt(value);
                if (!isNaN(num) && num > 0) {
                    plugin.settings.parameters.maximum_interval = num;
                    await plugin.saveSettings();
                }
            });
    });

    maxIntervalSetting.addExtraButton((btn) => {
        btn.setIcon("reset")
            .setTooltip("Сбросить")
            .onClick(async () => {
                plugin.settings.parameters.maximum_interval =
                    DEFAULT_SETTINGS.parameters.maximum_interval;
                maxIntervalText.setValue(
                    DEFAULT_SETTINGS.parameters.maximum_interval.toString(),
                );
                await plugin.saveSettings();
            });
    });

    // Минимальный интервал повторения (в минутах)
    const minReviewIntervalSetting = new Setting(containerEl)
        .setName(i18n.t("settings.fsrs_algorithm.minimum_review_interval.name"))
        .setDesc(i18n.t("settings.fsrs_algorithm.minimum_review_interval.desc"));

    let minReviewIntervalText: import("obsidian").TextComponent;
    minReviewIntervalSetting.addText((text) => {
        minReviewIntervalText = text;
        text.setPlaceholder("120")
            .setValue(
                plugin.settings.minimum_review_interval_minutes.toString(),
            )
            .onChange(async (value) => {
                const num = parseInt(value);
                if (
                    !isNaN(num) &&
                    num >= MIN_REVIEW_INTERVAL_MINUTES &&
                    num <= MAX_REVIEW_INTERVAL_MINUTES
                ) {
                    plugin.settings.minimum_review_interval_minutes = num;
                    await plugin.saveSettings();
                }
            });
    });

    minReviewIntervalSetting.addExtraButton((btn) => {
        btn.setIcon("reset")
            .setTooltip("Сбросить")
            .onClick(async () => {
                plugin.settings.minimum_review_interval_minutes =
                    DEFAULT_SETTINGS.minimum_review_interval_minutes;
                minReviewIntervalText.setValue(
                    DEFAULT_SETTINGS.minimum_review_interval_minutes.toString(),
                );
                await plugin.saveSettings();
            });
    });
}
