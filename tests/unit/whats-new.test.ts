import { describe, expect, it } from "vitest";
import {
    findWhatsNewContent,
    getWhatsNewContent,
    majorMinorVersion,
    shouldShowWhatsNew,
    whatsNewVersionTitle,
    type WhatsNewLocale,
} from "../../src/whats-new";

const releases: Record<string, Partial<Record<WhatsNewLocale, string>>> = {
    "0.21.0": {
        en: "## English notes",
        ru: "## Русские заметки",
        zh: "## 中文说明",
    },
    "0.22.0": {
        en: "Only English",
    },
    "0.23.0": {
        ru: "   ",
    },
};

describe("shouldShowWhatsNew", () => {
    it("показывает обзор после обновления на другую версию", () => {
        expect(shouldShowWhatsNew("0.21.0", "0.20.0")).toBe(true);
    });

    it("не показывает повторно для той же версии", () => {
        expect(shouldShowWhatsNew("0.21.0", "0.21.0")).toBe(false);
    });

    it("показывает обзор при первой установке", () => {
        expect(shouldShowWhatsNew("0.21.0", "")).toBe(true);
    });

    it("не показывает обзор при смене только патча", () => {
        expect(shouldShowWhatsNew("0.21.1", "0.21.0")).toBe(false);
    });

    it("показывает обзор при смене минорной версии", () => {
        expect(shouldShowWhatsNew("0.22.0", "0.21.5")).toBe(true);
    });

    it("ничего не показывает при пустой версии", () => {
        expect(shouldShowWhatsNew("", "")).toBe(false);
    });
});

describe("majorMinorVersion", () => {
    it("отбрасывает патч", () => {
        expect(majorMinorVersion("1.0.2")).toBe("1.0");
    });
});

describe("whatsNewVersionTitle", () => {
    it("добавляет 🎉 только к 1.0.0", () => {
        expect(whatsNewVersionTitle("1.0.0")).toBe("1.0.0 🎉");
        expect(whatsNewVersionTitle("1.1.0")).toBe("1.1.0");
    });
});

describe("findWhatsNewContent", () => {
    it("возвращает текст для выбранной локали", () => {
        expect(findWhatsNewContent(releases, "0.21.0", "ru")).toBe(
            "## Русские заметки",
        );
        expect(findWhatsNewContent(releases, "0.21.0", "zh")).toBe(
            "## 中文说明",
        );
    });

    it("откатывается на английский, если локали нет", () => {
        expect(findWhatsNewContent(releases, "0.22.0", "ru")).toBe(
            "Only English",
        );
    });

    it("откатывается на английский для неподдерживаемой локали", () => {
        expect(findWhatsNewContent(releases, "0.21.0", "fr")).toBe(
            "## English notes",
        );
    });

    it("возвращает null для отсутствующей версии", () => {
        expect(findWhatsNewContent(releases, "0.99.0", "ru")).toBeNull();
    });

    it("считает пустой текст отсутствующим", () => {
        expect(findWhatsNewContent(releases, "0.23.0", "ru")).toBeNull();
    });
});

describe("getWhatsNewContent", () => {
    it("добавляет сообщение предыдущей версии после текущего", () => {
        const content = getWhatsNewContent("1.1.0", "ru");
        expect(content).not.toBeNull();
        expect(content).toContain("file.path");
        expect(content).toContain("## 1.0.0 🎉");
        expect(content).toContain("FSRS-7");
        expect(content!.indexOf("file.path")).toBeLessThan(
            content!.indexOf("## 1.0.0 🎉"),
        );
    });

    it("для 1.0.0 не добавляет ничего лишнего", () => {
        const content = getWhatsNewContent("1.0.0", "ru");
        expect(content).toContain("FSRS-7");
        expect(content).not.toContain("file.path");
    });

    it("возвращает null для неизвестной версии", () => {
        expect(getWhatsNewContent("9.9.9", "ru")).toBeNull();
    });
});
