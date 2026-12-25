import { expect, it } from "vitest";
import type { ArgumentCard } from "./argument-board";
import { checkArgument } from "./argument-note";

const card = (id: string, text: string, evidence: ArgumentCard[] = []) => ({ id, text, evidence });

const board = {
  claim: card("c", "Bike lanes make a city safer"),
  reasons: [
    card("r", "Fewer crashes\nA barrier keeps cars out.", [
      card("e", "Injuries fell 45% in one survey."),
    ]),
    card("gone", "A reason since rewritten"),
  ],
  objections: [],
  loose: [card("p", "Picture: chart.png")],
  others: [],
};

const note = [
  { text: "Bike lanes make a city safer", heading: true },
  { text: "Fewer crashes", heading: true },
  {
    text: "A barrier keeps cars out. Injuries fell 45% in one survey.[^1] Children ride to school.",
  },
  { text: "Yes." },
  { text: "Evidence: Injuries fell 45% in one survey." },
  { text: "References", heading: true },
  { text: "Smith, A long title about bike lanes, 2020." },
];

it("finds each card in the note, and says which are not there", () => {
  const check = checkArgument(board, note);
  expect(check.found.get("c")).toBe(0);
  expect(check.found.get("r")).toBe(1);
  expect(check.found.get("e")).toBe(2);
  expect(check.missing).toEqual(["gone"]);
});

it("lists the sentences no card holds, without the bibliography", () => {
  expect(checkArgument(board, note).unmapped).toEqual(["Children ride to school."]);
});
