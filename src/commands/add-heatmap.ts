import { App, Editor } from "obsidian";
import type FsrsPlugin from "../main";
import { showNotice } from "../utils/notice";
import { verboseLog } from "../utils/logger";
import { findInsertLine } from "./add-default-table";

const HEATMAP_BLOCK = "```fsrs-heatmap\n```\n";

/**
 * Вставляет блок `fsrs-heatmap` в позицию курсора.
 * Использует findInsertLine из add-default-table.
 */
export async function insertHeatmap(
    app: App,
    plugin: FsrsPlugin,
    editor?: Editor,
): Promise<void> {
    try {
        const activeFile = app.workspace.getActiveFile();
        if (!activeFile) {
            showNotice("notices.no_active_file");
            return;
        }

        if (!activeFile.path.endsWith(".md")) {
            return;
        }

        verboseLog("Команда: Вставить fsrs-heatmap в", activeFile.name);

        if (editor) {
            const cursor = editor.getCursor();
            const content = await app.vault.read(activeFile);
            const lines = content.split("\n");
            const insertLine = findInsertLine(lines, cursor.line);

            let newContent: string;
            if (insertLine >= lines.length) {
                newContent =
                    content.trimEnd() + "\n\n" + HEATMAP_BLOCK + "\n";
            } else {
                const before = lines.slice(0, insertLine).join("\n");
                const after = lines.slice(insertLine + 1).join("\n");
                newContent =
                    (before ? before + "\n" : "") +
                    "\n" +
                    HEATMAP_BLOCK +
                    "\n" +
                    (after ? after : "");
            }

            await app.vault.modify(activeFile, newContent);
            const newLines = newContent.split("\n");
            const blockLineCount = HEATMAP_BLOCK.split("\n").length + 2;
            const newCursorLine = Math.min(
                insertLine + blockLineCount,
                newLines.length - 1,
            );
            editor.setCursor(newCursorLine, 0);
        } else {
            await app.vault.process(activeFile, (data) => {
                const frontmatterMatch = /^(---\n[\s\S]*?\n---)/.exec(data);
                if (frontmatterMatch) {
                    const afterFm =
                        frontmatterMatch.index + frontmatterMatch[0].length;
                    return (
                        data.slice(0, afterFm) +
                        "\n\n" +
                        HEATMAP_BLOCK +
                        "\n" +
                        data.slice(afterFm)
                    );
                }
                return "\n" + HEATMAP_BLOCK + "\n" + data;
            });
        }

        plugin.notifyFsrsTableRenderers();

        verboseLog("fsrs-heatmap добавлен в", activeFile.name);
    } catch (error) {
        console.error("Ошибка при вставке fsrs-heatmap:", error);
        showNotice("notices.card_processing_error");
    }
}
