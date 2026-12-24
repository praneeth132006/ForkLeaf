// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import { eraseLocalData } from "./erase-local";

it("removes settings and every database, then starts again", async () => {
  window.localStorage.setItem("forkleaf:note-memory", '{"x::secret.md":{}}');
  await new Promise<void>((resolve) => {
    const open = indexedDB.open("forkleaf", 1);
    open.onsuccess = () => {
      open.result.close();
      resolve();
    };
  });
  const reload = vi.fn();
  await eraseLocalData(reload);
  expect(window.localStorage.length).toBe(0);
  expect(await indexedDB.databases()).toEqual([]);
  expect(reload).toHaveBeenCalledTimes(1);
});
