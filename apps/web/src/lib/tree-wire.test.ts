import { describe, expect, it } from "vitest";
import type { TreeNode } from "@forkleaf/types";
import { packTree, unpackTree } from "./tree-wire";

const tree: TreeNode[] = [
  {
    path: "a",
    name: "a",
    kind: "folder",
    children: [
      {
        path: "a/deep",
        name: "deep",
        kind: "folder",
        children: [{ path: "a/deep/x.md", name: "x.md", kind: "file", sha: "s1", size: 0 }],
      },
      { path: "a/2.md", name: "2.md", kind: "file", sha: "s2", size: 12 },
      { path: "a/10.md", name: "10.md", kind: "file", sha: "s3" },
    ],
  },
  { path: "empty", name: "empty", kind: "folder", children: [] },
  { path: "README.md", name: "README.md", kind: "file", sha: "s4", size: 9 },
];

describe("the packed tree", () => {
  it("comes back exactly as it was, order included", () => {
    expect(unpackTree(JSON.parse(JSON.stringify(packTree(tree))))).toEqual(tree);
  });

  it("copes with nothing at all", () => {
    expect(unpackTree(packTree([]))).toEqual([]);
  });
});
