import type { Setting } from "obsidian";

/**
 * Строка настроек: имя/описание для поиска и императивный рендер контрола.
 * Структурно совместима с SettingDefinitionRender из Obsidian 1.13+,
 * но не тянет типы API 1.13 в код при минимальной версии приложения ниже.
 */
export interface SettingItemDefinition {
    name: string;
    desc?: string;
    aliases?: string[];
    render: (setting: Setting) => void | (() => void);
}

/** Группа настроек с заголовком */
export interface SettingGroupDefinition {
    type: "group";
    heading: string;
    items: SettingItemDefinition[];
}

export type SettingEntryDefinition =
    | SettingItemDefinition
    | SettingGroupDefinition;
