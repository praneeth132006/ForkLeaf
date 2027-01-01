import type { TreeNode } from "@forkleaf/types";

/**
 * Every folder path in a tree, depth-first, so nesting reads in order.
 *
 * Shared because three places need the same list and the same order: the
 * sidebar's "new note in…" menu, the folder picker in the new-folder dialog,
 * and any test that wants to assert against what those offer. Two independent
 * copies of a depth-first walk is two chances for them to disagree about
 * whether `a/b` comes before `a/c`.
 */
export function collectFolders(nodes: readonly TreeNode[]): string[] {
  // Asked for on every render by several dialogs, of a tree that changes only
  // when the repository does. A copy, so a caller may sort or add to its own.
  const known = foldersOf.get(nodes);
  if (known) return [...known];

  const paths: string[] = [];

  const walk = (list: readonly TreeNode[]) => {
    for (const node of list) {
      if (node.kind !== "folder") continue;
      paths.push(node.path);
      walk(node.children ?? []);
    }
  };

  walk(nodes);
  foldersOf.set(nodes, paths);
  return [...paths];
}

const foldersOf = new WeakMap<readonly TreeNode[], string[]>();

/** Every note path in a tree, for checking a remembered path still exists. */
export function collectFilePaths(nodes: readonly TreeNode[]): string[] {
  const paths: string[] = [];

  const walk = (list: readonly TreeNode[]) => {
    for (const node of list) {
      if (node.kind === "file") paths.push(node.path);
      walk(node.children ?? []);
    }
  };

  walk(nodes);
  return paths;
}

/** Each file's SHA on GitHub, by path. Files not pushed yet have none. */
export function shasIn(nodes: readonly TreeNode[]): Map<string, string> {
  const shas = new Map<string, string>();

  const walk = (list: readonly TreeNode[]) => {
    for (const node of list) {
      if (node.kind === "file" && node.sha) shas.set(node.path, node.sha);
      walk(node.children ?? []);
    }
  };

  walk(nodes);
  return shas;
}

/**
 * Where a note named in a dialog goes: the folder chosen in the picker, plus
 * any folders typed into the name with slashes.
 *
 * `ideas/Q3/plan` under `work` is the note `plan` in `work/ideas/Q3`. Empty
 * segments — a leading, trailing or doubled slash — are dropped rather than
 * turned into folders with no name.
 */
export function notePlacement(parent: string, name: string): { folder: string; title: string } {
  const segments = name
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  const title = segments.pop() ?? "";
  const folder = [parent, ...segments].filter(Boolean).join("/");
  return { folder, title };
}
