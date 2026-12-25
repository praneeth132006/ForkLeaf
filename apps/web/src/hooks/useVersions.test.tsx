// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { versionsOf } from "@/lib/versions";
import { useVersions } from "./useVersions";

it("keeps the text from before the first change, and drops it when the note is sealed", async () => {
  const view = renderHook(({ content, sealed }) => useVersions("w", "note.md", content, sealed), {
    initialProps: { content: "as opened", sealed: false },
  });
  view.rerender({ content: "as opened, changed", sealed: false });
  view.rerender({ content: "as opened, changed again", sealed: false });
  await waitFor(async () =>
    expect((await versionsOf("w", "note.md")).map((each) => each.content)).toEqual(["as opened"]),
  );
  view.rerender({ content: "SEALED", sealed: true });
  await waitFor(async () => expect(await versionsOf("w", "note.md")).toEqual([]));
});
