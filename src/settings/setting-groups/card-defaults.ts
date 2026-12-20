import type MyPlugin from "../../main";
import type {
    SettingEntryDefinition,
    SettingGroupDefinition,
    SettingItemDefinition,
} from "../setting-definitions";
import { i18n } from "../../utils/i18n";
import { DEFAULT_SETTINGS } from "../types";

/**
 * Определения группы настроек по умолчанию для новых карточек.
 * Включает настройки: default_initial_stability, default_initial_difficulty.
 */
export function cardDefaultsDefinitions(
    plugin: MyPlugin,
): SettingEntryDefinition[] {
    const items: SettingItemDefinition[] = [
        {
            name: i18n.t("settings.card_defaults.initial_stability.name"),
            desc: i18n.t("settings.card_defaults.initial_stability.desc"),
            render: (setting) => {
                let stabilityText: import("obsidian").TextComponent;
                setting.addText((text) => {
                    stabilityText = text;
                    text.setPlaceholder(
                        i18n.t(
                            "settings.card_defaults.initial_stability.placeholder",
                        ),
                    )
                        .setValue(
                            plugin.settings.default_initial_stability.toString(),
                        )
                        .onChange(async (value) => {
                            const num = parseFloat(value);
                            if (!isNaN(num)) {
                                plugin.settings.default_initial_stability = num;
                                await plugin.saveSettings();
                            }
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.default_initial_stability =
                                DEFAULT_SETTINGS.default_initial_stability;
                            stabilityText.setValue(
                                DEFAULT_SETTINGS.default_initial_stability.toString(),
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
        {
            name: i18n.t("settings.card_defaults.initial_difficulty.name"),
            desc: i18n.t("settings.card_defaults.initial_difficulty.desc"),
            render: (setting) => {
                let difficultyText: import("obsidian").TextComponent;
                setting.addText((text) => {
                    difficultyText = text;
                    text.setPlaceholder(
                        i18n.t(
                            "settings.card_defaults.initial_difficulty.placeholder",
                        ),
                    )
                        .setValue(
                            String(
                                plugin.settings.default_initial_difficulty,
                            ),
                        )
                        .onChange(async (value) => {
                            const numValue = parseFloat(value);
                            if (!isNaN(numValue)) {
                                plugin.settings.default_initial_difficulty =
                                    numValue;
                                await plugin.saveSettings();
                            }
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.default_initial_difficulty =
                                DEFAULT_SETTINGS.default_initial_difficulty;
                            difficultyText.setValue(
                                DEFAULT_SETTINGS.default_initial_difficulty.toString(),
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
    ];

    const group: SettingGroupDefinition = {
        type: "group",
        heading: i18n.t("settings.card_defaults.heading"),
        items,
    };
    return [group];
}
