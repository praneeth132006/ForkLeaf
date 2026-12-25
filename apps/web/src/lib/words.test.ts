import { expect, it } from "vitest";
import { ask, terms } from "./ask";
import { buildSupportIndex, checkClaim, isClaim } from "./claims";
import { compareRecall } from "./explain-back";
import { wordsOf } from "./words";

it("keeps Hindi vowels with their letters and splits Japanese and Chinese", () => {
  expect(wordsOf("दिल्ली की आबादी")).toEqual(["दिल्ली", "की", "आबादी"]);
  expect(wordsOf("猫は魚を食べる").length).toBeGreaterThan(3);
  expect(wordsOf("plain words, 34")).toEqual(["plain", "words", "34"]);
});

it("leaves out the small words of the sentence's own language only", () => {
  expect(terms("Die Hauptstadt der Republik ist Berlin")).toEqual([
    "hauptstadt",
    "republik",
    "berlin",
  ]);
  // "die" is a small word in German and the whole point in English.
  expect(terms("Bees die after they sting")).toContain("die");
});

const claims: [string, string, string][] = [
  [
    "Spanish",
    "La vacuna reduce el riesgo de contagio en los adultos mayores.",
    "Creo que la vacuna reduce el riesgo de contagio en adultos.",
  ],
  [
    "French",
    "Le vaccin réduit le risque de contagion chez les adultes âgés.",
    "Peut-être que le vaccin réduit le risque chez les adultes.",
  ],
  [
    "German",
    "Die Impfung senkt das Risiko und ist für Erwachsene immer kostenlos.",
    "Vielleicht ist die Impfung für alle Erwachsenen kostenlos.",
  ],
  [
    "Hindi",
    "यह टीका बुजुर्ग लोगों में संक्रमण का खतरा घटाता है।",
    "शायद यह टीका बुजुर्ग लोगों में संक्रमण का खतरा घटाता है।",
  ],
  [
    "Japanese",
    "このワクチンは高齢者の感染リスクを減少させる効果がある。",
    "このワクチンは高齢者の感染リスクを減少させると思う。",
  ],
  [
    "Chinese",
    "这种疫苗可以减少老年人感染病毒的风险。",
    "也许这种疫苗可以减少老年人感染病毒的风险。",
  ],
];
it.each(claims)(
  "tells a claim from a guess in %s, and finds what backs it",
  (_name, claim, guess) => {
    expect(isClaim(claim)).toBe(true);
    expect(isClaim(guess)).toBe(false);
    const index = buildSupportIndex([{ path: "source.md", title: "Source", content: claim }]);
    expect(checkClaim(index, claim, "essay.md").status).toBe("supported");
    expect(checkClaim(buildSupportIndex([]), claim, "essay.md").status).toBe("unsupported");
  },
);

it("marks a recollection in other languages", () => {
  const german = compareRecall(
    "Die Mitochondrien erzeugen die Energie der Zelle.\n\nDer Zellkern speichert das Erbgut.",
    "Die Energie der Zelle wird von den Mitochondrien erzeugt.",
  );
  expect(german.sentences.map((each) => each.status)).toEqual(["remembered", "missed"]);
  expect(german.sentences[1]!.missing).toEqual(["zellkern", "speichert", "erbgut"]);

  const japanese = compareRecall(
    "ミトコンドリアは細胞のエネルギーを作る。\n\n細胞核は遺伝情報を保存する。",
    "ミトコンドリアが細胞のエネルギーを作る。",
  );
  expect(japanese.sentences[0]!.status).toBe("remembered");
  expect(japanese.sentences[1]!.status).not.toBe("remembered");
});

it("answers a question asked in Japanese or Hindi", () => {
  const source = (content: string) => [{ path: "a.md", title: "A", content }];
  expect(ask("東京の人口", source("東京の人口は約1400万人である。")).passages).toHaveLength(1);
  expect(ask("दिल्ली की आबादी", source("दिल्ली की आबादी तीन करोड़ है।")).passages).toHaveLength(1);
});
