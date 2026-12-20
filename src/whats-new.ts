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
    "1.0.0": {
        ru: `Привет!

Это обновление переводит плагин на **FSRS-7** — новую версию алгоритма от авторов FSRS. Ядро переписано, и вот что изменилось:

- **34 параметра вместо 21** — модель лучше описывает, как вы запоминаете.
- **Двойной трек стабильности** — у карточки теперь две стабильности, быстрая и медленная; кривая забывания считается как их взвешенная сумма.
- **Новый расчёт интервала** — метод Ньютона с бисекцией вместо аналитической формулы.
- **Перенос проверен бит-в-бит** — результаты для новой карточки сверены с эталонной fsrs-rs.
- **Минимальный интервал повторения теперь настраивается** — от 10 минут до суток (раньше было жёстко 120 минут).

Делать ничего не нужно: история повторений в frontmatter не меняется, состояния карточек пересчитаются сами.

---

А теперь важное. Мне очень нужна обратная связь — особенно от тех нескольких человек, которые пользуются плагином. Честно, мне до сих пор удивительно, что он кому-то нравится, и очень интересно, кто вы и как вы им пользуетесь.

Расскажите о себе в Discord: **[https://discord.gg/njMXuRcR](https://discord.gg/njMXuRcR)**

Что нравится, что бесит, чего не хватает — я читаю всё. Спасибо, что вы здесь!`,
        en: `Hi!

This update moves the plugin to **FSRS-7**, the new version of the algorithm from the FSRS authors. The core has been rewritten, and here's what changed:

- **34 parameters instead of 21** — the model describes how you remember things better.
- **Dual stability track** — a card now has two stabilities, fast and slow; the forgetting curve is their weighted sum.
- **New interval calculation** — Newton's method with bisection instead of the analytic formula.
- **Port verified bit-for-bit** — results for a new card match the reference fsrs-rs implementation.
- **Minimum review interval is now configurable** — from 10 minutes to 24 hours (previously hardcoded to 120 minutes).

Nothing to do on your side: review history in frontmatter doesn't change, and card states are recomputed automatically.

---

Now the important part. I really need your feedback — especially from the few people who use the plugin. Honestly, it's still surprising to me that anyone likes it, and I'm really curious who you are and how you use it.

Tell me about yourself on Discord: **[https://discord.gg/njMXuRcR](https://discord.gg/njMXuRcR)**

What you like, what drives you nuts, what's missing — I read everything. Thanks for being here!`,
        zh: `你好！

这次更新将插件切换到了 **FSRS-7** —— FSRS 作者发布的新版算法。核心全部重写，变化如下：

- **参数从 21 个增加到 34 个** —— 模型能更准确地描述你的记忆方式。
- **双稳定性轨道** —— 卡片现在有快、慢两条稳定性，遗忘曲线是二者的加权和。
- **新的间隔计算** —— 用牛顿法配合二分法取代了解析公式。
- **逐位比对验证** —— 新卡片的结果与参考实现 fsrs-rs 逐位一致。
- **最小复习间隔现在可以配置** —— 从 10 分钟到 24 小时（之前固定为 120 分钟）。

你不需要做任何事：frontmatter 里的复习历史不变，卡片状态会自动重新计算。

---

接下来说点重要的。我非常需要你的反馈 —— 特别是那几位正在使用插件的朋友。说实话，到现在我还是很惊讶居然有人喜欢它，也非常好奇你们是谁、是怎么用的。

来 Discord 介绍一下自己吧：**[https://discord.gg/njMXuRcR](https://discord.gg/njMXuRcR)**

喜欢什么、哪里想吐槽、还缺什么 —— 我每一条都会看。谢谢你在这里！`,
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
