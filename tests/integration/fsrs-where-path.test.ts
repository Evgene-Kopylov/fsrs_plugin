import { describe, it, expect, beforeEach } from "vitest";
import { parseSqlBlock } from "../../src/utils/fsrs-table-params";
import { FsrsCache } from "../../src/utils/fsrs/fsrs-cache";
import { reviewCard, fillCache } from "./helpers";

describe("WHERE file.path ~ '^папка/'", () => {
    const cache = new FsrsCache();
    const now = new Date("2026-01-25T12:00:00Z");

    beforeEach(() => {
        fillCache(cache, [
            reviewCard("Тема/алгебра.md"),
            reviewCard("Тема/геометрия.md"),
            reviewCard("Другое/физика.md"),
        ]);
    });

    it("возвращает карточки только из указанной папки", () => {
        const sql = `SELECT file.path as "Путь"
WHERE file.path ~ '^Тема/'
LIMIT 20`;

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(2);
        const paths = result.cards.map((c) => c.card.filePath).sort();
        expect(paths).toEqual(["Тема/алгебра.md", "Тема/геометрия.md"]);
    });
});
