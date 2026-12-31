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

А теперь важное. Мне очень нужна обратная связь от вас. Кто вы и как вы пользуетесь плагином?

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

Now the important part. I really need your feedback. Who are you and how do you use the plugin?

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

接下来说点重要的。我非常需要你们的反馈。你们是谁、是怎么使用这个插件的？

来 Discord 介绍一下自己吧：**[https://discord.gg/njMXuRcR](https://discord.gg/njMXuRcR)**

喜欢什么、哪里想吐槽、还缺什么 —— 我每一条都会看。谢谢你在这里！`,
    },
    "1.1.0": {
        ru: `Что нового в 1.1.0:

- **Фильтр по папке в таблицах** — появилось поле \`file.path\` с полным путём к карточке. Чтобы показать только карточки из папки, добавьте в запрос \`WHERE file.path ~ '^Математика/'\`.
- **Извлекаемость на кнопке статистики** — вместо иконки 📊 видно текущее R карточки в процентах. Процент обновляется сам, пока заметка открыта.
- **Текущее состояние в истории повторений** — сверху таблицы истории появилась строка «Сейчас»: D, S, R и сколько дней прошло с последнего повторения.

Делать ничего не нужно — обновление только добавляет новое.`,
        en: `What's new in 1.1.0:

- **Folder filter in tables** — new \`file.path\` field with the full card path. To show only cards from a folder, add \`WHERE file.path ~ '^Math/'\` to your query.
- **Retrievability on the stats button** — the 📊 icon is replaced by the card's current R as a percentage. It updates automatically while the note is open.
- **Current state in review history** — the history table now starts with a "Now" row showing D, S, R, and days since the last review.

Nothing to do on your side — this update only adds features.`,
        zh: `1.1.0 更新内容：

- **表格按文件夹筛选** —— 新增 \`file.path\` 字段，包含卡片的完整路径。只显示某个文件夹中的卡片，请在查询中添加 \`WHERE file.path ~ '^Математика/'\`。
- **统计按钮显示可提取性** —— 📊 图标替换为卡片当前 R 的百分比，笔记打开时会自动更新。
- **复习历史中的当前状态** —— 历史表格顶部新增“现在”一行，显示 D、S、R 以及距上次复习的天数。

无需任何操作——本次更新只是新增功能。`,
    },
};

const FALLBACK_LOCALE: WhatsNewLocale = "en";

/** Заголовок версии в модалке: 🎉 только у первого стабильного релиза 1.0.0 */
export function whatsNewVersionTitle(version: string): string {
    return version === "1.0.0" ? `${version} 🎉` : version;
}

/** Версия без патча: `major.minor` */
export function majorMinorVersion(version: string): string {
    return version.split(".").slice(0, 2).join(".");
}

/** Нужно ли показать обзор: патчи новой версией не считаются */
export function shouldShowWhatsNew(
    currentVersion: string,
    lastSeenVersion: string,
): boolean {
    const current = majorMinorVersion(currentVersion);
    return current.length > 0 && current !== majorMinorVersion(lastSeenVersion);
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

/** Сравнивает версии вида `major.minor.patch` */
function compareVersions(a: string, b: string): number {
    const partsA = a.split(".").map(Number);
    const partsB = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) {
        const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
        if (diff !== 0) return diff;
    }
    return 0;
}

/**
 * Обзор встроенных данных для версии и локали:
 * сообщение текущей версии, затем сообщения предыдущих (новые сверху)
 */
export function getWhatsNewContent(
    version: string,
    locale: string,
): string | null {
    const current = findWhatsNewContent(WHATS_NEW_RELEASES, version, locale);
    if (!current) return null;

    const older = Object.keys(WHATS_NEW_RELEASES)
        .filter((releaseVersion) => compareVersions(releaseVersion, version) < 0)
        .sort((a, b) => compareVersions(b, a))
        .map((releaseVersion) => {
            const text = findWhatsNewContent(
                WHATS_NEW_RELEASES,
                releaseVersion,
                locale,
            );
            return text
                ? `## ${whatsNewVersionTitle(releaseVersion)}\n\n${text}`
                : null;
        })
        .filter((text): text is string => text !== null);

    return [current, ...older].join("\n\n---\n\n");
}
