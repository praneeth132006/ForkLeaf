import { expect, it } from "vitest";
import { COMPETITORS } from "./comparisons";
import { SITE_DESCRIPTION } from "./site";

it("keeps page descriptions within what a search result shows", () => {
  for (const text of [SITE_DESCRIPTION, ...COMPETITORS.map((each) => each.description)]) {
    expect(text.length, text).toBeLessThanOrEqual(160);
  }
});
