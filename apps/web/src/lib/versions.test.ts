import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { forgetVersions, KEEP_PER_NOTE, keepVersion, moveVersions, versionsOf } from "./versions";

const texts = async (path: string) => (await versionsOf("w", path)).map((each) => each.content);

it("keeps versions newest first, and the same text once", async () => {
  const now = Date.now();
  await keepVersion("w", "a.md", "one", now);
  await keepVersion("w", "a.md", "two", now + 1);
  await keepVersion("w", "a.md", "two", now + 2);
  await keepVersion("other", "a.md", "elsewhere", now);
  expect(await texts("a.md")).toEqual(["two", "one"]);
});

it("follows a rename, and leaves nothing behind when forgotten", async () => {
  await moveVersions("w", "a.md", "b.md");
  expect(await texts("a.md")).toEqual([]);
  expect(await texts("b.md")).toEqual(["two", "one"]);
  await forgetVersions("w", "b.md");
  expect(await texts("b.md")).toEqual([]);
});

it("drops the oldest, by number and by age", async () => {
  const now = Date.now();
  await keepVersion("w", "old.md", "last month", now - 40 * 86_400_000);
  for (let i = 0; i < KEEP_PER_NOTE + 3; i += 1) await keepVersion("w", "c.md", `v${i}`, now + i);
  expect(await versionsOf("w", "c.md")).toHaveLength(KEEP_PER_NOTE);
  expect(await texts("old.md")).toEqual([]);
});

it("forgets a whole notebook without touching another", async () => {
  await forgetVersions("w");
  expect(await texts("c.md")).toEqual([]);
  expect(await versionsOf("other", "a.md")).toHaveLength(1);
});
