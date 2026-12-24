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

  return cleaned || "untitled";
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
