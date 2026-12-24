import type { TreeNode } from "@forkleaf/types";

/**
 * A file tree as it travels to the browser.
 *
 * As nested JSON, every file repeats its folder's path, its own name and five
 * property names: 5.2 MB for thirty thousand notes. Here each folder is
 * written once and files are parallel columns, which is a third of that and
 * far quicker to parse.
 *
 * Files are listed folder by folder in display order, so rebuilding the tree
 * needs no sorting: a folder is made when its first file arrives, and that is
 * already its place.
 */
export interface PackedTree {
  /** Folder paths, each once. */
  dirs: string[];
  /** For each file: its folder, as an index into `dirs`, or -1 for the root. */
  in: number[];
  names: string[];
  shas: string[];
  sizes: number[];
}

export function packTree(tree: readonly TreeNode[]): PackedTree {
  const packed: PackedTree = { dirs: [], in: [], names: [], shas: [], sizes: [] };

  const walk = (nodes: readonly TreeNode[], dir: number) => {
    for (const node of nodes) {
      if (node.kind === "folder") {
        walk(node.children ?? [], packed.dirs.push(node.path) - 1);
        continue;
      }
      packed.in.push(dir);
      packed.names.push(node.name);
      packed.shas.push(node.sha ?? "");
      packed.sizes.push(node.size ?? -1);
    }
  };

  walk(tree, -1);
  return packed;
}

export function unpackTree(packed: PackedTree): TreeNode[] {
  const root: TreeNode[] = [];
  const children = new Map<string, TreeNode[]>([["", root]]);

  // Parents are always listed before the folders inside them.
  const lists = packed.dirs.map((path) => {
    const cut = path.lastIndexOf("/");
    const node = { path, name: path.slice(cut + 1), kind: "folder" as const, children: [] };
    children.get(cut === -1 ? "" : path.slice(0, cut))!.push(node);
    children.set(path, node.children);
    return node.children as TreeNode[];
  });

  packed.names.forEach((name, index) => {
    const dir = packed.in[index]!;
    const sha = packed.shas[index];
    const size = packed.sizes[index]!;
    (dir === -1 ? root : lists[dir]!).push({
      path: dir === -1 ? name : `${packed.dirs[dir]}/${name}`,
      name,
      kind: "file",
      ...(sha ? { sha } : {}),
      ...(size >= 0 ? { size } : {}),
    });
  });

  return root;
}
