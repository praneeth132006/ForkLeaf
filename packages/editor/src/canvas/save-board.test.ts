import { expect, it } from "vitest";
import { handoutHtml } from "./save-board";

it("sets an argument out on a page, with its evidence and answers", () => {
  const card = (id: string, text: string) => ({ id, text, evidence: [] });
  const html = handoutHtml({
    claim: card("c", "Lanes <save> lives"),
    reasons: [{ ...card("r", "Fewer crashes"), evidence: [card("e", "Down 45%")] }],
    objections: [{ ...card("o", "They cost a lot"), answers: [card("a", "Less than crashes")] }],
    loose: [],
    others: [],
  });
  expect(html).toContain("Lanes &#60;save&#62; lives");
  expect(html).toContain("<b>Evidence:</b> Down 45%");
  expect(html).toContain("<b>Answer:</b> Less than crashes");
  expect(html).not.toContain("Other points");
});
