import { describe, expect, it } from "vitest";
import { countWords, documentStats } from "./analyze";
import { foldForSearch, slugifyFilename } from "./paths";
import { aliasesOf, createLinkResolver } from "./wikilinks";

describe("names in other scripts", () => {
  it.each([
    ["プログラミングのガイド", "プログラミングのガイド"],
    ["हिन्दी में नोट", "हिन्दी-में-नोट"],
    ["한국어 노트", "한국어-노트"],
    ["می‌خواهم", "می‌خواهم"],
    ["Ελληνικά", "ελληνικά"],
    ["Café Über Ñandú", "cafe-uber-nandu"],
  ])("%s is saved as %s", (title, name) => {
    const slug = slugifyFilename(title);
    expect(slug).toBe(name.normalize("NFC"));
    expect(slug).toBe(slug.normalize("NFC"));
  });

  it("does not take two Japanese words for one", () => {
    const resolve = createLinkResolver([
      { path: "ハス.md", title: "ハス" },
      { path: "バス.md", title: "バス" },
    ]);
    expect(resolve("バス")?.path).toBe("バス.md");
    expect(resolve("ハス")?.path).toBe("ハス.md");
  });

  it("still finds an accented name typed without them", () => {
    expect(createLinkResolver([{ path: "café.md", title: "Café" }])("cafe")?.path).toBe("café.md");
    expect(foldForSearch("Über")).toBe("uber");
  });

  it("counts a Hindi word once", () => {
    expect(countWords("हिन्दी में नोट")).toBe(3);
  });
});

describe("other ways to name a note", () => {
  it("finds it by alias, after its own name and title", () => {
    const resolve = createLinkResolver([
      { path: "kubernetes.md", title: "Kubernetes", aliases: ["k8s", "Plan"] },
      { path: "plan.md", title: "Plan" },
    ]);
    expect(resolve("K8s")?.path).toBe("kubernetes.md");
    expect(resolve("plan")?.path).toBe("plan.md");
  });

  it("reads aliases as a list or as one line", () => {
    expect(aliasesOf({ aliases: ["a", " b "] })).toEqual(["a", "b"]);
    expect(aliasesOf({ alias: "a, b" })).toEqual(["a", "b"]);
    expect(aliasesOf({})).toEqual([]);
  });

  it("finds a folder link after the notebook moved into a folder", () => {
    const resolve = createLinkResolver([
      { path: "obsidian/Archive/Index.md", title: "Index" },
      { path: "Index.md", title: "Index" },
    ]);
    expect(resolve("Archive/Index")?.path).toBe("obsidian/Archive/Index.md");
    expect(resolve("Other/Index")).toBeNull();
  });
});

describe("counting in scripts without spaces", () => {
  const sentence = "私は毎日新しいノートを書いています。";

  it("counts words, not runs", () => {
    expect(countWords(sentence)).toBeGreaterThan(6);
    expect(countWords(sentence)).toBeLessThan(sentence.length);
    expect(countWords("ฉันเขียนบันทึกทุกวัน")).toBeGreaterThan(3);
    expect(countWords("two English words")).toBe(3);
  });

  it("times reading by characters", () => {
    expect(documentStats("本".repeat(3000)).readingMinutes).toBe(6);
    expect(documentStats("word ".repeat(450)).readingMinutes).toBe(2);
  });
});
