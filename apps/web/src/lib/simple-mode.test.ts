import { expect, it } from "vitest";
import { rankCommands } from "./command-list";
import { simpler } from "./simple-mode";

it("leaves the rest out of the list, and still finds it by name", () => {
  const commands = [
    { id: "tasks", label: "Show every open to-do", group: "Organise", run: () => {} },
    { id: "publish", label: "Publish this note", group: "Share", run: () => {} },
  ];
  expect(rankCommands(simpler(commands), "").map((each) => each.id)).toEqual(["tasks"]);
  expect(rankCommands(simpler(commands), "publish").map((each) => each.id)).toEqual(["publish"]);
});
