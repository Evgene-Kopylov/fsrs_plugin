import { describe, it, expect, beforeEach } from "vitest";
import { parseSqlBlock } from "../../src/utils/fsrs-table-params";
import { FsrsCache } from "../../src/utils/fsrs/fsrs-cache";
import { reviewCard, fillCache } from "./helpers";

describe("WHERE contains(file.tags, ...)", () => {
    const cache = new FsrsCache();
    const now = new Date("2026-01-25T12:00:00Z");

    beforeEach(() => {
        fillCache(cache, [
            reviewCard("сон.md", {}, ["#сон", "#здоровье"]),
            reviewCard("спорт.md", {}, ["#спорт", "#тренировка"]),
            reviewCard("пусто.md"),
        ]);
    });

    it("находит карточку по тегу с #", () => {
        const sql = [
            "SELECT file",
            'WHERE contains(file.tags, "#сон")',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(1);
        expect(result.cards[0].card.filePath).toBe("сон.md");
    });

    it("находит карточку по тегу без #", () => {
        const sql = [
            "SELECT file",
            'WHERE contains(file.tags, "сон")',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(1);
        expect(result.cards[0].card.filePath).toBe("сон.md");
    });

    it("регистронезависимый поиск", () => {
        const sql = [
            "SELECT file",
            'WHERE contains(file.tags, "#Сон")',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(1);
    });

    it("комбинируется с числовым условием", () => {
        const sql = [
            "SELECT file",
            'WHERE contains(file.tags, "#сон") AND retrievability > 0.5',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(1);
    });

    it("пустой тег не находит", () => {
        const sql = [
            "SELECT file",
            'WHERE contains(file.tags, "#отсутствует")',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(0);
    });

    it("!contains — исключает карточку по тегу", () => {
        const sql = [
            "SELECT file",
            'WHERE !contains(file.tags, "#сон")',
            "LIMIT 20",
        ].join("\n");

        const result = cache.query(parseSqlBlock(sql), now);

        expect(result.errors).toEqual([]);
        expect(result.cards).toHaveLength(2);
        const paths = result.cards.map((c) => c.card.filePath).sort();
        expect(paths).toEqual(["пусто.md", "спорт.md"]);
    });
});
