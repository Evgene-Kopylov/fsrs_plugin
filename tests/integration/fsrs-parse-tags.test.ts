import { describe, it, expect } from "vitest";
import { parseCardDataFromFrontmatter } from "../../src/utils/fsrs";

describe("parseCardDataFromFrontmatter — теги из YAML", () => {
    it("извлекает tags: [сон, здоровье] с # и нижним регистром", () => {
        const frontmatter = [
            "reviews:",
            "  - date: 2026-01-01T10:00:00Z",
            "    rating: 2",
            "tags:",
            "  - сон",
            "  - Здоровье",
        ].join("\n");

        const result = parseCardDataFromFrontmatter(frontmatter, "test.md");

        expect(result.success).toBe(true);
        expect(result.card?.tags).toEqual(["#сон", "#здоровье"]);
    });

    it("однострочный tags: [сон, здоровье]", () => {
        const frontmatter = [
            "reviews:",
            "  - date: 2026-01-01T10:00:00Z",
            "    rating: 2",
            "tags: [сон, здоровье]",
        ].join("\n");

        const result = parseCardDataFromFrontmatter(frontmatter, "test.md");

        expect(result.success).toBe(true);
        expect(result.card?.tags).toContain("#сон");
        expect(result.card?.tags).toContain("#здоровье");
    });

    it("одиночный tags: сон", () => {
        const frontmatter = [
            "reviews:",
            "  - date: 2026-01-01T10:00:00Z",
            "    rating: 2",
            "tags: сон",
        ].join("\n");

        const result = parseCardDataFromFrontmatter(frontmatter, "test.md");

        expect(result.success).toBe(true);
        expect(result.card?.tags).toEqual(["#сон"]);
    });

    it("без поля tags — undefined", () => {
        const frontmatter = [
            "reviews:",
            "  - date: 2026-01-01T10:00:00Z",
            "    rating: 2",
        ].join("\n");

        const result = parseCardDataFromFrontmatter(frontmatter, "test.md");

        expect(result.success).toBe(true);
        expect(result.card?.tags).toBeUndefined();
    });
});
