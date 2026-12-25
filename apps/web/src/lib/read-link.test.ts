import { expect, it } from "vitest";
import { packNote, unpackNote } from "./read-link";

it("carries a note in a link, whatever alphabet it is in", async () => {
  const note = { title: "日本語 & हिन्दी", markdown: "# Hé\n\n- [ ] one\n".repeat(50) };
  const hash = (await packNote(note))!;
  expect(hash).toMatch(/^#n=[\w-]+$/);
  expect(await unpackNote(hash)).toEqual(note);
});

it("makes no link that nobody could send", async () => {
  let state = 1;
  const noise = Array.from({ length: 20_000 }, () => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return state.toString(36);
  }).join("");
  expect(await packNote({ title: "", markdown: noise })).toBeNull();
});

it("says nothing of a link that is cut short, made up, or unpacks to too much", async () => {
  const hash = (await packNote({ title: "a", markdown: "some words to carry" }))!;
  expect(await unpackNote(hash.slice(0, -6))).toBeNull();
  expect(await unpackNote("#n=!!!")).toBeNull();
  expect(await unpackNote("")).toBeNull();
  const bomb = (await packNote({ title: "", markdown: " ".repeat(3_000_000) }))!;
  expect(await unpackNote(bomb)).toBeNull();
});
