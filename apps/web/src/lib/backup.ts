import type { Note } from "@forkleaf/types";

/**
 * Saves every note, with its properties and the pictures held in this browser,
 * as one .zip laid out like the notebook.
 */
export async function saveBackup(
  notes: Note[],
  assetUrls: Readonly<Record<string, string>>,
  now = new Date(),
): Promise<void> {
  if (notes.length === 0) throw new Error("There are no notes to copy yet.");
  const { downloadResult, exportWorkspace } = await import("@forkleaf/exporter");
  const files = await Promise.all(
    Object.entries(assetUrls).map(async ([path, url]) => ({
      path,
      blob: await (await fetch(url)).blob(),
    })),
  );
  const { blob } = await exportWorkspace(
    notes,
    "md",
    { includeFrontmatter: true, renderDiagrams: false, theme: "light" },
    undefined,
    files,
  );
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  downloadResult({ blob, filename: `forkleaf-backup-${day}.zip` });
}
