import { serializeDocument } from "@forkleaf/markdown-engine";
import type { LocalAsset, Note } from "@forkleaf/types";
import type { LocalDatabase } from "./ports";

/**
 * Notes deleted on this device, kept for a while in case that was a mistake.
 *
 * Git history covers a connected notebook. A notebook that lives only in this
 * browser had nothing: Delete was the end of the note and of every picture in
 * it. So the text, and any image that goes with it, is put here first.
 *
 * Each deletion is a record of its own, with a small list to find them by, so
 * deleting a folder of five hundred notes does not rewrite all five hundred
 * for each one.
 */

export const KEEP_DELETED_DAYS = 30;

export interface DeletedItem {
  id: string;
  path: string;
  /** ISO timestamp of the deletion. */
  deletedAt: string;
}

export interface DeletedContent extends DeletedItem {
  /** The whole file, properties included. Null for an image or a PDF. */
  raw: string | null;
  /** The images only this note used, or the file itself. */
  assets: LocalAsset[];
}

const listKey = (workspaceId: string) => `deleted:${workspaceId}`;
const itemKey = (id: string) => `deletedItem:${id}`;

export class RecentlyDeleted {
  private count = 0;

  constructor(
    private readonly db: LocalDatabase,
    private readonly now: () => Date,
  ) {}

  /**
   * Puts something in the bin, returning its id, or null when this browser has
   * no room for a copy. Deleting is how room gets made, so that does not stop
   * the deletion.
   */
  async keep(
    workspaceId: string,
    path: string,
    note: Pick<Note, "content" | "frontmatter"> | null,
    assets: LocalAsset[],
  ): Promise<string | null> {
    const deletedAt = this.now().toISOString();
    this.count += 1;
    const id = `${workspaceId}::${deletedAt}-${this.count}::${path}`;
    const raw = note
      ? /\.(md|mdx|markdown)$/i.test(path)
        ? serializeDocument(note.content, note.frontmatter)
        : note.content
      : null;

    try {
      await this.db.putMeta<DeletedContent>(itemKey(id), { id, path, deletedAt, raw, assets });
      const list = (await this.db.getMeta<DeletedItem[]>(listKey(workspaceId))) ?? [];
      await this.db.putMeta(listKey(workspaceId), [{ id, path, deletedAt }, ...list]);
      return id;
    } catch {
      await this.db.deleteMeta(itemKey(id)).catch(() => undefined);
      return null;
    }
  }

  /** What is in the bin, newest first, after dropping what has been there too long. */
  async list(workspaceId: string): Promise<DeletedItem[]> {
    const list = (await this.db.getMeta<DeletedItem[]>(listKey(workspaceId))) ?? [];
    const oldest = this.now().getTime() - KEEP_DELETED_DAYS * 86_400_000;
    const expired = list.filter((item) => Date.parse(item.deletedAt) < oldest);
    if (expired.length === 0) return list;
    await this.forget(
      workspaceId,
      expired.map((item) => item.id),
    );
    return list.filter((item) => !expired.includes(item));
  }

  read(id: string): Promise<DeletedContent | undefined> {
    return this.db.getMeta<DeletedContent>(itemKey(id));
  }

  /** Removes items for good. */
  async forget(workspaceId: string, ids: readonly string[]): Promise<void> {
    const gone = new Set(ids);
    const list = (await this.db.getMeta<DeletedItem[]>(listKey(workspaceId))) ?? [];
    await this.db.putMeta(
      listKey(workspaceId),
      list.filter((item) => !gone.has(item.id)),
    );
    for (const id of gone) await this.db.deleteMeta(itemKey(id));
  }

  /** Everything, for a workspace that is itself being removed. */
  async forgetAll(workspaceId: string): Promise<void> {
    const list = (await this.db.getMeta<DeletedItem[]>(listKey(workspaceId))) ?? [];
    for (const item of list) await this.db.deleteMeta(itemKey(item.id));
    await this.db.deleteMeta(listKey(workspaceId));
  }
}
