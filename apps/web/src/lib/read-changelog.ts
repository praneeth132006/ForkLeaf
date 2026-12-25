import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseChangelog } from "./changelog";

/**
 * CHANGELOG.md, as copied into the app's `content/` by
 * scripts/copy-changelog.mjs before dev and build.
 *
 * The path is marked for the bundler to leave alone. Left to work out a
 * runtime path itself, it traced the whole project into the page's server code.
 */
export async function readChangelog(): Promise<string> {
  try {
    return await readFile(
      path.join(/* turbopackIgnore: true */ process.cwd(), "content", "CHANGELOG.md"),
      "utf8",
    );
  } catch {
    return "";
  }
}

/** The day something last shipped, or null when that is not known. */
export async function lastRelease(): Promise<string | null> {
  const dates = parseChangelog(await readChangelog()).flatMap((release) => release.date ?? []);
  return dates.sort().pop() ?? null;
}
