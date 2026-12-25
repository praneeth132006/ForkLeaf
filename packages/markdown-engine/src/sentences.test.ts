import { expect, it } from "vitest";
import { splitSentences } from "./sentences";

it("does not end a sentence at an abbreviation or a decimal", () => {
  expect(splitSentences("We met at 10 a.m. on Monday. Dr. Osei gave 3.5 mg. See Fig. 3.")).toEqual([
    "We met at 10 a.m. on Monday.",
    "Dr. Osei gave 3.5 mg.",
    "See Fig. 3.",
  ]);
});

it("splits other scripts, and lines", () => {
  expect(splitSentences("猫は寝る。犬は走る。")).toEqual(["猫は寝る。", "犬は走る。"]);
  expect(splitSentences("बिल्ली सोती है। कुत्ता दौड़ता है।")).toHaveLength(2);
  expect(splitSentences("one line\nanother")).toEqual(["one line", "another"]);
});
