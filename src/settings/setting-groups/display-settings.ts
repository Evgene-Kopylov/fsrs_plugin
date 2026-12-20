import type { ColorComponent } from "obsidian";
import type MyPlugin from "../../main";
import type {
    SettingEntryDefinition,
    SettingGroupDefinition,
    SettingItemDefinition,
} from "../setting-definitions";
import {
    FALLBACK_ACCENT_COLOR,
    FALLBACK_BUTTON_COLOR,
    OBSIDIAN_ACCENT_VAR,
} from "../../constants";
import { i18n } from "../../utils/i18n";
import { setVerboseLoggingEnabled } from "../../utils/logger";
import { DEFAULT_SETTINGS } from "../types";

const BODY_CLASS = "fsrs-hide-frontmatter";
const BUTTON_KEYS = ["again", "hard", "good", "easy"] as const;

/** Включает/выключает CSS-скрытие фронтматтера в попапах */
export function setBodyHideFrontmatter(on: boolean): void {
    activeDocument.body.classList.toggle(BODY_CLASS, on);
}

function rgbToHex(rgb: string): string {
    const m = rgb.match(/\d+/g);
    if (!m || m.length < 3) return FALLBACK_ACCENT_COLOR;
    return (
        "#" +
        m
            .slice(0, 3)
            .map((n) => parseInt(n, 10).toString(16).padStart(2, "0"))
            .join("")
    );
}

/** Акцентный цвет Obsidian: вычисляем CSS-переменную через пробный элемент */
function resolveAccentColor(parent: HTMLElement): string {
    const accentProbe = parent.createDiv();
    accentProbe.setAttribute("style", `color: ${OBSIDIAN_ACCENT_VAR}`);
    const accentColor = rgbToHex(
        getComputedStyle(accentProbe).color || FALLBACK_ACCENT_COLOR,
    );
    accentProbe.remove();
    return accentColor;
}

function buttonDefaultColor(key: (typeof BUTTON_KEYS)[number]): string {
    return (
        getComputedStyle(activeDocument.body)
            .getPropertyValue(`--fsrs-color-${key}`)
            .trim() || FALLBACK_BUTTON_COLOR
    );
}

/**
 * Определения группы настроек отображения.
 * Включает автоматическую кнопку, логирование, скрытие frontmatter,
 * тепловую карту и кастомные названия/цвета кнопок повторения.
 */
export function displaySettingDefinitions(
    plugin: MyPlugin,
): SettingEntryDefinition[] {
    const displayItems: SettingItemDefinition[] = [
        {
            name: i18n.t("settings.display.auto_add_button.name"),
            desc: i18n.t("settings.display.auto_add_button.desc"),
            render: (setting) => {
                let toggleComponent: import("obsidian").ToggleComponent;
                setting.addToggle((toggle) => {
                    toggleComponent = toggle;
                    toggle
                        .setValue(plugin.settings.auto_add_review_button)
                        .onChange(async (value) => {
                            plugin.settings.auto_add_review_button = value;
                            await plugin.saveSettings();
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.auto_add_review_button =
                                DEFAULT_SETTINGS.auto_add_review_button;
                            toggleComponent.setValue(
                                DEFAULT_SETTINGS.auto_add_review_button,
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
        {
            name: i18n.t("settings.display.verbose_logging.name"),
            desc: i18n.t("settings.display.verbose_logging.desc"),
            render: (setting) => {
                let toggleComponent: import("obsidian").ToggleComponent;
                setting.addToggle((toggle) => {
                    toggleComponent = toggle;
                    toggle
                        .setValue(plugin.settings.verbose_logging)
                        .onChange(async (value) => {
                            plugin.settings.verbose_logging = value;
                            setVerboseLoggingEnabled(value);
                            await plugin.saveSettings();
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.verbose_logging =
                                DEFAULT_SETTINGS.verbose_logging;
                            toggleComponent.setValue(
                                DEFAULT_SETTINGS.verbose_logging,
                            );
                            setVerboseLoggingEnabled(
                                DEFAULT_SETTINGS.verbose_logging,
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
        {
            name: i18n.t("settings.display.hide_frontmatter.name"),
            desc: i18n.t("settings.display.hide_frontmatter.desc"),
            render: (setting) => {
                let toggleComponent: import("obsidian").ToggleComponent;
                setting.addToggle((toggle) => {
                    toggleComponent = toggle;
                    toggle
                        .setValue(plugin.settings.hide_frontmatter_in_preview)
                        .onChange(async (value) => {
                            plugin.settings.hide_frontmatter_in_preview =
                                value;
                            setBodyHideFrontmatter(value);
                            await plugin.saveSettings();
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.hide_frontmatter_in_preview =
                                DEFAULT_SETTINGS.hide_frontmatter_in_preview;
                            toggleComponent.setValue(
                                DEFAULT_SETTINGS.hide_frontmatter_in_preview,
                            );
                            setBodyHideFrontmatter(
                                DEFAULT_SETTINGS.hide_frontmatter_in_preview,
                            );
                            await plugin.saveSettings();
                        });
                });
            },
        },
        {
            name: i18n.t("settings.display.heatmap_target.name"),
            desc: i18n.t("settings.display.heatmap_target.desc"),
            render: (setting) => {
                let heatmapTargetSlider: import("obsidian").SliderComponent;
                setting.addSlider((slider) => {
                    heatmapTargetSlider = slider;
                    slider
                        .setLimits(1, 100, 1)
                        .setValue(plugin.settings.heatmap_target_count)
                        .onChange(async (value) => {
                            plugin.settings.heatmap_target_count = value;
                            plugin.notifyFsrsTableRenderers();
                            await plugin.saveSettings();
                        });

                    // Нативный input для реалтайм-обновления при движении ползунка
                    const range = setting.settingEl.querySelector(
                        'input[type="range"]',
                    );
                    if (range) {
                        range.addEventListener("input", () => {
                            plugin.settings.heatmap_target_count = Number(
                                (range as HTMLInputElement).value,
                            );
                            plugin.notifyFsrsTableRenderers();
                        });
                    }
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.heatmap_target_count =
                                DEFAULT_SETTINGS.heatmap_target_count;
                            heatmapTargetSlider.setValue(
                                DEFAULT_SETTINGS.heatmap_target_count,
                            );
                            await plugin.saveSettings();
                            plugin.notifyFsrsTableRenderers();
                        });
                });
            },
        },
        {
            name: i18n.t("settings.display.heatmap_color.name"),
            desc: i18n.t("settings.display.heatmap_color.desc"),
            render: (setting) => {
                const accentColor = resolveAccentColor(setting.settingEl);
                let heatmapColorPicker: ColorComponent;
                setting.addColorPicker((color) => {
                    heatmapColorPicker = color;
                    color
                        .setValue(
                            plugin.settings.heatmap_color || accentColor,
                        )
                        .onChange(async (value) => {
                            // Если цвет совпадает с акцентным — стираем (пустая строка → accent)
                            plugin.settings.heatmap_color =
                                value === accentColor ? "" : value;
                            await plugin.saveSettings();
                            plugin.notifyFsrsTableRenderers();
                        });
                });

                setting.addExtraButton((btn) => {
                    btn.setIcon("reset")
                        .setTooltip("Сбросить")
                        .onClick(async () => {
                            plugin.settings.heatmap_color = "";
                            heatmapColorPicker.setValue(accentColor);
                            await plugin.saveSettings();
                            plugin.notifyFsrsTableRenderers();
                        });
                });
            },
        },
    ];

    const buttonItems: SettingItemDefinition[] = BUTTON_KEYS.map((key) => ({
        name: i18n.t(`settings.display.custom_button_labels.${key}`),
        aliases: [i18n.t("settings.display.custom_button_labels.desc")],
        render: (setting) => {
            // Поле для названия кнопки
            let textComponent: import("obsidian").TextComponent;
            setting.addText((text) => {
                textComponent = text;
                text.setPlaceholder(
                    i18n.t(
                        `settings.display.custom_button_labels.placeholder_${key}`,
                    ),
                )
                    .setValue(plugin.settings.customButtonLabels?.[key] ?? "")
                    .onChange(async (value) => {
                        if (!plugin.settings.customButtonLabels) {
                            plugin.settings.customButtonLabels = {
                                again: "",
                                hard: "",
                                good: "",
                                easy: "",
                            };
                        }
                        plugin.settings.customButtonLabels[key] = value;
                        await plugin.saveSettings();
                    });
            });

            // Поле для цвета кнопки
            const defaultColor = buttonDefaultColor(key);
            let colorComponent: ColorComponent;
            setting.addColorPicker((color) => {
                colorComponent = color;
                color
                    .setValue(
                        plugin.settings.customButtonColors?.[key] ||
                            defaultColor,
                    )
                    .onChange(async (value) => {
                        if (!plugin.settings.customButtonColors) {
                            plugin.settings.customButtonColors = {
                                again: "",
                                hard: "",
                                good: "",
                                easy: "",
                            };
                        }
                        // Если цвет совпадает с дефолтным CSS — стираем (пустая строка → CSS-переменная)
                        plugin.settings.customButtonColors[key] =
                            value.toUpperCase() === defaultColor.toUpperCase()
                                ? ""
                                : value;
                        await plugin.saveSettings();
                    });
            });

            // Кнопка сброса имени и цвета
            setting.addExtraButton((btn) => {
                btn.setIcon("reset")
                    .setTooltip(
                        i18n.t(
                            "settings.display.custom_button_labels.reset_tooltip",
                        ),
                    )
                    .onClick(async () => {
                        if (!plugin.settings.customButtonLabels) {
                            plugin.settings.customButtonLabels = {
                                again: "",
                                hard: "",
                                good: "",
                                easy: "",
                            };
                        }
                        plugin.settings.customButtonLabels[key] = "";
                        textComponent.setValue("");

                        if (!plugin.settings.customButtonColors) {
                            plugin.settings.customButtonColors = {
                                again: "",
                                hard: "",
                                good: "",
                                easy: "",
                            };
                        }
                        plugin.settings.customButtonColors[key] = "";
                        colorComponent.setValue(defaultColor);

                        await plugin.saveSettings();
                    });
            });
        },
    }));

    const displayGroup: SettingGroupDefinition = {
        type: "group",
        heading: i18n.t("settings.display.heading"),
        items: displayItems,
    };
    const buttonsGroup: SettingGroupDefinition = {
        type: "group",
        heading: i18n.t("settings.display.custom_button_labels.name"),
        items: buttonItems,
    };
    return [displayGroup, buttonsGroup];
}
