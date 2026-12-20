import {
    App,
    Notice,
    PluginSettingTab,
    Setting,
    type DropdownComponent,
    type SettingDefinitionItem,
} from "obsidian";
import type {
    SettingEntryDefinition,
    SettingGroupDefinition,
    SettingItemDefinition,
} from "./setting-definitions";
import type MyPlugin from "../main";
import { fsrsParameterDefinitions } from "./setting-groups/fsrs-parameters";
import { cardDefaultsDefinitions } from "./setting-groups/card-defaults";
import { displaySettingDefinitions } from "./setting-groups/display-settings";
import { filteringDefinitions } from "./setting-groups/filtering-settings";
import { i18n } from "../utils/i18n";
import { updateCommandNames } from "../commands/index";

/**
 * Основной класс вкладки настроек FSRS плагина.
 * Отдаёт декларативные определения для Obsidian 1.13+,
 * а для старых версий рендерит их через display().
 */
export class FsrsSettingTab extends PluginSettingTab {
    plugin: MyPlugin;

    constructor(app: App, plugin: MyPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    private async applyLanguage(
        value: "system" | "en" | "ru" | "zh",
    ): Promise<void> {
        this.plugin.settings.language = value;
        if (value === "system") {
            i18n.setLocale(i18n.resolveLocale("system"));
        } else {
            i18n.setLocale(value);
        }
        updateCommandNames(this.plugin.app);
        await this.plugin.saveSettings();
        new Notice(i18n.t("notices.settings_changed_reload"));
    }

    private languageDefinition(): SettingItemDefinition {
        return {
            name: i18n.t("settings.language.heading"),
            desc: i18n.t("settings.language.desc"),
            render: (setting) => {
                let languageDropdown: DropdownComponent;

                setting.addDropdown((dropdown) => {
                    languageDropdown = dropdown;
                    dropdown
                        .addOption(
                            "system",
                            i18n.t("settings.language.system"),
                        )
                        .addOption("en", i18n.t("settings.language.en"))
                        .addOption("ru", i18n.t("settings.language.ru"))
                        .addOption("zh", i18n.t("settings.language.zh"))
                        .setValue(this.plugin.settings.language || "system")
                        .onChange(
                            async (
                                value: "system" | "en" | "ru" | "zh",
                            ) => {
                                await this.applyLanguage(value);
                            },
                        );
                });

                setting.addExtraButton((button) => {
                    button
                        .setIcon("reset")
                        .setTooltip(i18n.t("settings.language.resetTooltip"))
                        .onClick(async () => {
                            await this.applyLanguage("system");
                            languageDropdown.setValue("system");
                        });
                });
            },
        };
    }

    private settingDefinitions(): SettingEntryDefinition[] {
        return [
            this.languageDefinition(),
            ...fsrsParameterDefinitions(this.plugin),
            ...cardDefaultsDefinitions(this.plugin),
            ...displaySettingDefinitions(this.plugin),
            ...filteringDefinitions(this.plugin),
        ];
    }

    getSettingDefinitions(): SettingDefinitionItem[] {
        return this.settingDefinitions();
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();
        renderLegacyDefinitions(containerEl, this.settingDefinitions());
    }
}

function isSettingGroup(
    item: SettingEntryDefinition,
): item is SettingGroupDefinition {
    return "type" in item && (item.type === "group" || item.type === "list");
}

/** Упрощённый рендер определений для Obsidian < 1.13 */
function renderLegacyDefinitions(
    containerEl: HTMLElement,
    items: SettingEntryDefinition[],
): void {
    for (const item of items) {
        if (isSettingGroup(item)) {
            containerEl.createEl("hr");
            if (item.heading) {
                new Setting(containerEl).setName(item.heading).setHeading();
            }
            if (item.items) {
                renderLegacyDefinitions(containerEl, item.items);
            }
            continue;
        }
        if ("render" in item && item.render) {
            const setting = new Setting(containerEl).setName(item.name);
            if (item.desc) setting.setDesc(item.desc);
            item.render(setting);
        }
    }
}
