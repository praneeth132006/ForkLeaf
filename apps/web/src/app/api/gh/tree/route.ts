import { type NextRequest } from "next/server";
import { handle, requireClient, readRepoRef } from "@/lib/api-helpers";
import { packTree } from "@/lib/tree-wire";

/**
 * Returns the file tree for a workspace.
 *
 * The notebook by default — markdown and PDF — since a repository can hold a
 * great deal that is neither. `all=1` asks for every file, which is what the
 * link repair needs: it can only find the image a broken note meant if it can
 * see the images.
 *
 * `packed=1` answers in the compact form of `lib/tree-wire`, with the commit it
 * was read at. Sent back as `known`, that commit gets `unchanged` for an answer
 * while the branch has not moved, instead of the whole list again. `renamed`
 * is added when the repository goes by another name on GitHub now.
 */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const { client } = await requireClient();
    const params = new URL(request.url).searchParams;
    const repo = readRepoRef(params);

    const include = params.get("all") === "1" ? "all" : "notes";

    if (params.get("packed") === "1") {
      const known = params.get("known");
      const answer = await client.listTreeSince(
        repo,
        known && /^[0-9a-f]{40,64}$/.test(known) ? known : null,
        { include },
      );
      return "unchanged" in answer
        ? answer
        : {
            version: answer.version,
            packed: packTree(answer.tree),
            ...(answer.renamed ? { renamed: answer.renamed } : {}),
          };
    }

    return { tree: await client.listTree(repo, { include }) };
  });
}
