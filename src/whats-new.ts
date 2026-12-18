/** Локализованный Markdown-текст обзора обновления */
export type WhatsNewLocale = "en" | "ru" | "zh";

/**
 * Обзоры обновлений: версия плагина → Markdown по локалям.
 * Ключ версии должен совпадать с `manifest.json`.
 */
export const WHATS_NEW_RELEASES: Record<
    string,
    Partial<Record<WhatsNewLocale, string>>
> = {
    "0.21.0": {
        ru: "## FSRS-7\n\nПлагин перешёл на алгоритм FSRS-7.",
        en: "## FSRS-7\n\nThe plugin has moved to the FSRS-7 algorithm.",
        zh: "## FSRS-7\n\n插件已升级到 FSRS-7 算法。",
    },
};

const FALLBACK_LOCALE: WhatsNewLocale = "en";

/** Нужно ли показать обзор для текущей версии, если уже показанный — другой */
export function shouldShowWhatsNew(
    currentVersion: string,
    lastSeenVersion: string,
): boolean {
    return currentVersion.length > 0 && currentVersion !== lastSeenVersion;
}

function toLocale(locale: string): WhatsNewLocale {
    if (locale === "ru" || locale === "zh") return locale;
    return FALLBACK_LOCALE;
}

/** Выбирает Markdown-текст обзора для версии и локали с откатом на английский */
export function findWhatsNewContent(
    releases: Readonly<Record<string, Partial<Record<WhatsNewLocale, string>>>>,
    version: string,
    locale: string,
): string | null {
    const release = releases[version];
    if (!release) return null;

    const localized = release[toLocale(locale)] ?? release[FALLBACK_LOCALE];
    const text = localized?.trim();
    return text ? text : null;
}

/** Обзор встроенных данных для версии и локали */
export function getWhatsNewContent(
    version: string,
    locale: string,
): string | null {
    return findWhatsNewContent(WHATS_NEW_RELEASES, version, locale);
}
