import { expect, it, vi } from "vitest";
import type { Note } from "@forkleaf/types";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  zip: vi.fn(async () => ({ blob: new Blob(["zip"]), filename: "notes.zip" })),
}));
vi.mock("@forkleaf/exporter", () => ({ downloadResult: mocks.save, exportWorkspace: mocks.zip }));

import { saveBackup } from "./backup";

it("saves notes with their properties, and the pictures beside them", async () => {
  const note = { path: "a/b.md", content: "# Hi\n", frontmatter: {} } as unknown as Note;
  await saveBackup([note], { "assets/p.png": "data:image/png;base64,AQID" }, new Date(2026, 0, 5));
  expect(mocks.zip).toHaveBeenCalledWith(
    [note],
    "md",
    expect.objectContaining({ includeFrontmatter: true }),
    undefined,
    [{ path: "assets/p.png", blob: expect.any(Blob) }],
  );
  expect(mocks.save).toHaveBeenCalledWith(
    expect.objectContaining({ filename: "forkleaf-backup-2026-01-05.zip" }),
  );
});

it("says so when there is nothing to copy", async () => {
  await expect(saveBackup([], {})).rejects.toThrow("no notes");
});
