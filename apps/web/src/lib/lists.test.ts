import { expect, it } from "vitest";
import { dropTicked, untickAll } from "./lists";

const list = "- [x] Milk\n- [ ] Eggs\n> 1. [X] Tea\n```\n- [x] code\n```";

it("opens every box again, leaving code alone", () => {
  expect(untickAll(list)).toEqual({
    content: "- [ ] Milk\n- [ ] Eggs\n> 1. [ ] Tea\n```\n- [x] code\n```",
    count: 2,
  });
});

it("takes out what is ticked", () => {
  expect(dropTicked(list)).toEqual({ content: "- [ ] Eggs\n```\n- [x] code\n```", count: 2 });
});
