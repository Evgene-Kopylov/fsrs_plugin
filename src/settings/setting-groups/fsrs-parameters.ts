import type MyPlugin from "../../main";
import type {
    SettingEntryDefinition,
    SettingGroupDefinition,
    SettingItemDefinition,
} from "../setting-definitions";
import { i18n } from "../../utils/i18n";
import { DEFAULT_SETTINGS } from "../types";
import {
    MAX_REVIEW_INTERVAL_MINUTES,
    MIN_REVIEW_INTERVAL_MINUTES,
} from "../../constants";

/**
 * Определения группы параметров алгоритма FSRS.
 * Включает настройки: request_retention, maximum_interval,
 * minimum_review_interval_minutes.
 */
export function fsrsParameterDefinitions(
    plugin: MyPlugin,
): SettingEntryDefinition[] {
    const items: SettingItemDefinition[] = [
        {
            name: i18n.t("settings.fsrs_algorithm.request_retention.name"),
            desc: i18n.t("settings.fsrs_algorithm.request_retention.desc"),
            render: (setting) => {
                let requestRetentionSlider: import("obsidian").SliderComponent;
                setting.addSlider((slider) => {
                    requestRetentionSlider = slider;
                    slider
                        .setLimits(0.5, 1.0, 0.001)
                        .setValue(plugin.settings.parameters.request_retention)
                        .onChange(async (value) => {
                            plugin.settings.parameters.request_retention = value;
                            await plugin.saveSettings();
                        });
                });

                setting.addExtraButton((btn) => {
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
            },
        },
        {
            name: i18n.t("settings.fsrs_algorithm.maximum_interval.name"),
            desc: i18n.t("settings.fsrs_algorithm.maximum_interval.desc"),
            render: (setting) => {
                let maxIntervalText: import("obsidian").TextComponent;
                setting.addText((text) => {
                    maxIntervalText = text;
                    text.setPlaceholder("36500")
                        .setValue(
                            plugin.settings.parameters.maximum_interval.toString(),
                        )
                        .onChange(async (value) => {
                            const num = parseInt(value);
                            if (!isNaN(num) && num > 0) {
                                plugin.settings.parameters.maximum_interval =
                                    num;
                                await plugin.saveSettings();
                            }
                        });
                });

                setting.addExtraButton((btn) => {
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
            },
        },
        {
            name: i18n.t(
                "settings.fsrs_algorithm.minimum_review_interval.name",
            ),
            desc: i18n.t(
                "settings.fsrs_algorithm.minimum_review_interval.desc",
            ),
            render: (setting) => {
                let minReviewIntervalText: import("obsidian").TextComponent;
                setting.addText((text) => {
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
                                plugin.settings.minimum_review_interval_minutes =
                                    num;
                                await plugin.saveSettings();
                            }
                        });
                });

                setting.addExtraButton((btn) => {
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
            },
        },
    ];

    const group: SettingGroupDefinition = {
        type: "group",
        heading: i18n.t("settings.fsrs_algorithm.heading"),
        items,
    };
    return [group];
}
