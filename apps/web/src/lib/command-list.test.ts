import { describe, expect, it, vi } from "vitest";
import type { Command } from "@/components/CommandPalette";
import { finishCommands, rankCommands } from "./command-list";

const make = (id: string, label: string, keywords = "", group = "Notes"): Command => ({
  id,
  label,
  keywords,
  group,
  run: vi.fn(),
});

const list = [
  make("learned-this-month", "What I learned this month", "flashcards report publish"),
  make("flashcards", "Flashcards", "cards review"),
  make("map-of-contents", "Write this note's map of contents", "moc"),
  make("map-argument", "Map the argument", "essay"),
];

describe("rankCommands", () => {
  it("puts a command's name before another's keywords", () => {
    expect(rankCommands(list, "flashcards")[0]!.id).toBe("flashcards");
    expect(rankCommands(list, "map")[0]!.id).toBe("map-argument");
  });

  it("finds words in any order, and nothing for nonsense", () => {
    expect(rankCommands(list, "contents map").map((each) => each.id)).toEqual(["map-of-contents"]);
    expect(rankCommands(list, "zzz")).toEqual([]);
  });
});

describe("finishCommands", () => {
  it("lists what needs GitHub, and says so", () => {
    const ask = vi.fn();
    const all = finishCommands(list, ask);
    const publish = rankCommands(all, "publish")[0]!;
    expect(publish).toMatchObject({ id: "publish", needs: "Needs GitHub", group: "Share" });
    void publish.run();
    expect(ask).toHaveBeenCalled();
    // Browsing stays short: what cannot be used is only shown to a search.
    expect(rankCommands(all, "").some((each) => each.needs)).toBe(false);
  });

  it("keeps the real command once there is a notebook on GitHub", () => {
    const real = make("publish", "Publish this note as a page…");
    const all = finishCommands([real], vi.fn());
    expect(all.filter((each) => each.id === "publish")).toEqual([
      expect.objectContaining({ run: real.run, group: "Share" }),
    ]);
  });
});
