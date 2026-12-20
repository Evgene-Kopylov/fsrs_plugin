import type MyPlugin from "../../main";
import type {
    SettingEntryDefinition,
    SettingGroupDefinition,
    SettingItemDefinition,
} from "../setting-definitions";
import { i18n } from "../../utils/i18n";
import {
    formatIgnorePatterns,
    parseIgnorePatterns,
} from "../../utils/fsrs/fsrs-filter";
import { DEFAULT_SETTINGS } from "../types";

/**
 * Определения группы настроек фильтрации файлов.
 * Включает настройку ignore_patterns.
 */
export function filteringDefinitions(
    plugin: MyPlugin,
): SettingEntryDefinition[] {
    const items: SettingItemDefinition[] = [
        {
            name: i18n.t("settings.filtering.ignore_patterns.name"),
            desc: i18n.t("settings.filtering.ignore_patterns.desc"),
            render: (setting) => {
                let ignoreTextArea: import("obsidian").TextAreaComponent;
                setting.addTextArea((text) => {
                    ignoreTextArea = text;
                    text.setPlaceholder(
                        `templates/
*.excalidraw.md`,
                    )
                        .setValue(
                            formatIgnorePatterns(
                                plugin.settings.ignore_patterns,
                            ),
                        )
                        .onChange(async (value) => {
                            const patterns = parseIgnorePatterns(value);
                            plugin.settings.ignore_patterns = patterns;
                            await plugin.saveSettings();
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.ignore_patterns =
                                DEFAULT_SETTINGS.ignore_patterns;
                            ignoreTextArea.setValue(
                                formatIgnorePatterns(
                                    DEFAULT_SETTINGS.ignore_patterns,
                                ),
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
    ];

    const group: SettingGroupDefinition = {
        type: "group",
        heading: i18n.t("settings.filtering.heading"),
        items,
    };
    return [group];
}
