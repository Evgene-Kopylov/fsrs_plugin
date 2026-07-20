import { describe, it, expect } from "vitest";
import { collectTags } from "../../src/main";

describe("collectTags", () => {
    it("fileCache.tags — Obsidian нормализует с #", () => {
        const result = collectTags(
            [{ tag: "#сон" }, { tag: "#здоровье" }],
            undefined,
        );
        expect(result).toEqual(["#сон", "#здоровье"]);
    });

    it("fileCache.tags — вложенные теги дают родителя", () => {
        // Obsidian для #сон/дневной генерирует и #сон, и #сон/дневной
        const result = collectTags(
            [{ tag: "#сон" }, { tag: "#сон/дневной" }],
            undefined,
        );
        expect(result).toContain("#сон");
        expect(result).toContain("#сон/дневной");
    });

    it("frontmatter.tags — строка без #", () => {
        const result = collectTags(undefined, "сон");
        expect(result).toEqual(["#сон"]);
    });

    it("frontmatter.tags — массив", () => {
        const result = collectTags(undefined, ["сон", "здоровье"]);
        expect(result).toEqual(["#сон", "#здоровье"]);
    });

    it("оба пустые — []", () => {
        expect(collectTags(undefined, undefined)).toEqual([]);
    });
});
