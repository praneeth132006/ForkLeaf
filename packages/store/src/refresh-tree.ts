import type { LocalDatabase, RemoteGateway, TreeRecord } from "./ports";

/**
 * Brings a cached tree up to date, asking only for what changed.
 *
 * `saved` is the write to this device, handed back rather than awaited so the
 * caller can show the tree before it is stored.
 */
export async function refreshTree(
  db: LocalDatabase,
  gateway: RemoteGateway,
  workspaceId: string,
  held: TreeRecord | undefined,
): Promise<{ record: TreeRecord; saved: Promise<void> }> {
  if (!gateway.listTreeSince) {
    const record: TreeRecord = { tree: await gateway.listTree(workspaceId) };
    return { record, saved: db.putTreeCache(workspaceId, record.tree) };
  }

  const answer = await gateway.listTreeSince(workspaceId, held?.version ?? null);
  if ("unchanged" in answer) {
    // Only ever an answer to the version that was sent.
    return { record: held!, saved: Promise.resolve() };
  }
  const record: TreeRecord = { tree: answer.tree, version: answer.version };
  return { record, saved: db.putTreeCache(workspaceId, record.tree, record.version) };
}
