import { describe, it, expect } from "vitest";
import { collectTags } from "../../src/main";

describe("collectTags", () => {
    it("metadataCache.tags — основной источник", () => {
        const result = collectTags(
            [{ tag: "#сон" }, { tag: "#здоровье" }],
            undefined,
        );
        expect(result).toEqual(["#сон", "#здоровье"]);
    });

    it("frontmatter.tags — строка без #", () => {
        const result = collectTags(undefined, "сон");
        expect(result).toEqual(["#сон"]);
    });

    it("frontmatter.tags — массив", () => {
        const result = collectTags(undefined, ["сон", "здоровье"]);
        expect(result).toEqual(["#сон", "#здоровье"]);
    });

    it("оба источника — объединяются", () => {
        const result = collectTags(
            [{ tag: "#спорт" }],
            ["сон"],
        );
        expect(result).toEqual(["#спорт", "#сон"]);
    });

    it("оба пустые — []", () => {
        expect(collectTags(undefined, undefined)).toEqual([]);
    });

    it("null и undefined — []", () => {
        expect(collectTags(null, undefined)).toEqual([]);
    });
});
