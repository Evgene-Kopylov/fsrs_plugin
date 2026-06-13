import { App } from "obsidian";
import { showNotice } from "../utils/notice";
import { extractFrontmatterWithMatch } from "../utils/fsrs-helper";

function hasReviewsField(frontmatter: string): boolean {
    return /^reviews\s*:/m.test(frontmatter);
}

/**
 * Проверяет, выведена ли карточка из повторений.
 */
function isRetired(frontmatter: string): boolean {
    return /^fsrs_retired\s*:\s*true\s*$/m.test(frontmatter);
}

/**
 * Выводит текущую карточку из повторений (добавляет `fsrs_retired: true`).
 */
export async function retireCurrentCard(
    app: App,
    rescanFile: (path: string) => Promise<void>,
    notifyRenderers: () => void,
): Promise<void> {
    const activeFile = app.workspace.getActiveFile();
    if (!activeFile) {
        showNotice("notices.no_active_file");
        return;
    }

    const content = await app.vault.read(activeFile);
    const frontmatterMatch = extractFrontmatterWithMatch(content);

    if (!frontmatterMatch) {
        showNotice("notices.no_frontmatter");
        return;
    }

    const frontmatter = frontmatterMatch.content;

    if (!hasReviewsField(frontmatter)) {
        showNotice("notices.not_fsrs_card");
        return;
    }

    if (isRetired(frontmatter)) {
        showNotice("notices.card_already_retired");
        return;
    }

    // Добавляем fsrs_retired: true перед reviews
    await app.vault.process(activeFile, (data) => {
        const match = extractFrontmatterWithMatch(data);
        if (!match) return data;

        const before = data.substring(0, match.match.index);
        const after = data.substring(match.match.index + match.match[0].length);

        const lines = match.content.split("\n");
        const reviewsIdx = lines.findIndex((l) => /^reviews\s*:/m.test(l));
        const insertIdx = reviewsIdx >= 0 ? reviewsIdx : lines.length;

        lines.splice(insertIdx, 0, "fsrs_retired: true");
        const updatedContent = lines.join("\n");

        return before + "---\n" + updatedContent + "\n---" + after;
    });

    await rescanFile(activeFile.path);
    notifyRenderers();
    showNotice("notices.card_retired");
}
