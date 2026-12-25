/**
 * Repo-relative path helpers.
 *
 * Every path in ForkLeaf is POSIX-style, relative to the repo root, and never
 * starts or ends with a slash. GitHub rejects paths containing `..` or leading
 * slashes, so normalisation happens here once rather than at each call site.
 */

/** Collapses separators and resolves `.`/`..` segments, refusing to escape the root. */
export function normalizePath(input: string): string {
  const segments: string[] = [];

  for (const raw of input.split("/")) {
    const segment = raw.trim();
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }

  return segments.join("/");
}

export function joinPath(...parts: string[]): string {
  return normalizePath(parts.join("/"));
}

export function dirname(path: string): string {
  const idx = normalizePath(path).lastIndexOf("/");
  return idx === -1 ? "" : path.slice(0, idx);
}

export function basename(path: string): string {
  return normalizePath(path).split("/").pop() ?? "";
}

export function extname(path: string): string {
  const base = basename(path);
  const idx = base.lastIndexOf(".");
  return idx <= 0 ? "" : base.slice(idx);
}

export function stripExtension(path: string): string {
  const ext = extname(path);
  return ext ? path.slice(0, -ext.length) : path;
}

export function isMarkdownPath(path: string): boolean {
  return /\.mdx?$/i.test(path);
}

/**
 * Drops the accents from Latin letters, and only from those.
 *
 * "Café" and "Cafe" are one word to anybody typing a filename. In other scripts
 * the same marks are part of the letter: without them プログラミング becomes
 * フロクラミンク and हिन्दी loses its vowels, which are different words. The text is
 * put back together (NFC) at the end, the form filesystems and git compare.
 */
export function foldAccents(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC");
}

/** For matching what somebody typed: case, accents and joiners make no difference. */
export function foldForSearch(text: string): string {
  return foldAccents(text).toLowerCase();
}

/** Names Windows keeps for itself, with or without an extension. */
const RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?=\.|$)/i;

/** File systems stop at 255 bytes; this leaves room for `-2.md` and a sync suffix. */
const LONGEST = 180;

/**
 * A file or folder name every computer accepts, changed only where it must be.
 *
 * One `con.md`, or one name of 300 letters, and the whole repository cannot be
 * cloned on Windows. The limit is in bytes because that is what is counted: a
 * Japanese or Hindi letter takes three.
 */
export function safeSegment(name: string): string {
  const extension = extname(name);
  const known = extension.length <= 10 ? extension : "";
  let stem = known ? name.slice(0, -known.length) : name;
  const bytes = new TextEncoder();
  if (bytes.encode(stem).length > LONGEST) {
    let kept = "";
    let used = 0;
    for (const letter of stem) {
      used += bytes.encode(letter).length;
      if (used > LONGEST) break;
      kept += letter;
    }
    // Not in the middle of a word, when there is a break near the end.
    stem = kept.replace(/([\s-])[^\s-]{0,30}$/u, "").trim() || kept;
  }
  stem = stem.replace(/[. ]+$/, "") || stem;
  return `${RESERVED.test(stem) ? stem.replace(RESERVED, "$&-note") : stem}${known}`;
}

/**
 * A file name kept the way somebody typed it, without its extension.
 *
 * For renaming, where the name is the thing being chosen. Only what no
 * computer accepts, or what would end a `[[link]]` early, becomes a dash.
 */
export function nameAsTyped(typed: string): string {
  const name = typed
    .replace(/\.(?:mdx?|markdown)$/i, "")
    .replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[.\s-]+|[.\s-]+$/g, "");
  return safeSegment(`${name || "untitled"}.md`).slice(0, -3);
}

/**
 * Turns a free-text note title into a safe filename segment.
 *
 * Uses an allowlist rather than a denylist: a denylist of "illegal on Windows"
 * characters keeps quietly letting new ones through, and a filename is the one
 * thing in this app that has to survive being cloned onto any OS.
 */
export function slugifyFilename(title: string): string {
  const cleaned = foldAccents(title)
    // Vowel signs (\p{M}) and the two joiners spell words in Indic scripts,
    // Arabic and Persian; they are not separators.
    .replace(/[^\p{L}\p{M}\p{N}\u200c\u200d._-]+/gu, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "")
    .toLowerCase();
  // A title of nothing but pictures keeps them; every current system can.
  const pictures = cleaned
    ? ""
    : (
        title.match(
          /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200d\ufe0f]+/gu,
        ) ?? []
      ).join("-");

  // Whole, so a title with a dot in it does not lose what follows as an "extension".
  return safeSegment(`${cleaned || pictures || "untitled"}.md`).slice(0, -3);
}

/**
 * Finds a path that does not collide with an existing one by appending `-2`,
 * `-3`, … before the extension.
 *
 * Case is ignored: `Plan.md` and `plan.md` are one file on a Mac or a Windows
 * machine, so a repository holding both loses one of them on checkout.
 */
export function uniquePath(desired: string, taken: Iterable<string>): string {
  const existing = new Set([...taken].map((path) => path.toLowerCase()));
  if (!existing.has(desired.toLowerCase())) return desired;

  const ext = extname(desired);
  const stem = stripExtension(desired);

  for (let n = 2; n < 1000; n += 1) {
    const candidate = `${stem}-${n}${ext}`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }

  return `${stem}-${Date.now()}${ext}`;
}

/** True when `path` sits inside `folder` (or `folder` is the repo root). */
export function isInsideFolder(path: string, folder: string): boolean {
  if (folder === "") return true;
  return path === folder || path.startsWith(`${folder}/`);
}

/** Removes a workspace's directory prefix, giving a path relative to the workspace. */
export function relativeToDirectory(path: string, directory: string): string {
  if (directory === "") return path;
  return path.startsWith(`${directory}/`) ? path.slice(directory.length + 1) : path;
}
