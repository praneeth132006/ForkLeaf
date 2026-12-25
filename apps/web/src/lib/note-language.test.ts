import { expect, it } from "vitest";
import { isEnglish, noteLanguage } from "./note-language";

it("reads a language code and nothing else", () => {
  expect(noteLanguage({ lang: "pt-BR" })).toBe("pt-BR");
  expect(noteLanguage({ language: "hi" })).toBe("hi");
  expect(noteLanguage({ language: "French" })).toBeNull();
  expect(noteLanguage({ lang: '"><script>' })).toBeNull();
  expect([null, "en", "en-GB", "fr", "enm"].map(isEnglish)).toEqual([
    true,
    true,
    true,
    false,
    false,
  ]);
});
