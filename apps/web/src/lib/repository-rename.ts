import type { LocalDatabase } from "@forkleaf/store";
import { workspaceId, type RepoRef, type Workspace } from "@forkleaf/types";

/**
 * Following a repository that was renamed, or moved to another owner, on GitHub.
 *
 * GitHub redirects the old name, so everything goes on working and nothing
 * says the name is out of date. The new one is read off GitHub's answers, and
 * this is what is done with it.
 *
 * The workspace keeps its id. Notes, unpushed changes, the cached tree and the
 * open tabs are all filed under it, so re-filing them would put writing that
 * exists nowhere else at risk for the sake of a label. After a rename an id is
 * therefore only a key: `workspace.repo` is what says which repository it is.
 */

export type RepoName = Pick<RepoRef, "owner" | "repo">;

/** GitHub treats names that differ only in case as the same repository. */
function sameRepository(a: RepoName, b: RepoName): boolean {
  return (
    a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase()
  );
}

/** The workspace under its repository's new name; the same object if unaffected. */
export function withRepositoryRenamed(
  workspace: Workspace,
  from: RepoName,
  to: RepoName,
): Workspace {
  if (workspace.isLocal) return workspace;

  const name = { owner: to.owner, repo: to.repo };
  const notes = sameRepository(workspace.repo, from);
  const pages = workspace.publishRepo && sameRepository(workspace.publishRepo, from);
  if (!notes && !pages) return workspace;

  return {
    ...workspace,
    ...(notes
      ? {
          repo: { ...workspace.repo, ...name },
          // A name that was never the repository's own is left alone.
          name: workspace.name === workspace.repo.repo ? to.repo : workspace.name,
        }
      : {}),
    ...(pages ? { publishRepo: { ...workspace.publishRepo!, ...name } } : {}),
  };
}

/** Stores the new name, along with every setting that was filed under the old one. */
export async function saveRepositoryRename(
  db: LocalDatabase,
  from: RepoName,
  to: RepoName,
): Promise<void> {
  // Settings first: a workspace saved under a name its settings have not
  // reached yet would come back with manual sync quietly turned off.
  const setting = (name: RepoName) => `syncPreference:${name.owner}/${name.repo}`;
  const preference = await db.getMeta(setting(from));
  if (preference !== undefined && (await db.getMeta(setting(to))) === undefined) {
    await db.putMeta(setting(to), preference);
  }

  for (const workspace of await db.listWorkspaces()) {
    const renamed = withRepositoryRenamed(workspace, from, to);
    if (renamed !== workspace) await db.putWorkspace(renamed);
  }

  try {
    moveStoredNames(window.localStorage, from, to);
  } catch {
    // Storage is refused in some private windows; there is nothing to move.
  }
}

/** Moves browser settings keyed `forkleaf:<what>:owner/repo…` to the new name. */
export function moveStoredNames(storage: Storage, from: RepoName, to: RepoName): void {
  const old = `:${from.owner}/${from.repo}`.toLowerCase();
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));

  for (const key of keys) {
    if (!key?.startsWith("forkleaf:")) continue;
    const at = key.toLowerCase().indexOf(old);
    if (at === -1) continue;

    // `@` after the name is a workspace id, which does not change; anything
    // else is a longer name that merely starts the same way.
    const rest = key.slice(at + old.length);
    if (rest !== "" && !/^[:#]/.test(rest)) continue;

    // Notification settings are filed in lower case throughout.
    const name = `${to.owner}/${to.repo}`;
    const next = `${key.slice(0, at)}:${key.startsWith("forkleaf:notify:") ? name.toLowerCase() : name}${rest}`;
    if (next === key) continue;

    const value = storage.getItem(key);
    if (value !== null && storage.getItem(next) === null) storage.setItem(next, value);
    storage.removeItem(key);
  }
}

/**
 * The id to file a repository under when it is connected or its branch changed.
 *
 * Normally spelled from its name. A renamed repository keeps the id it already
 * has, so connecting it again does not list it twice; and a new repository that
 * takes over a renamed one's old name must not take over its notes with it.
 */
export function idForRepository(repo: RepoRef, workspaces: readonly Workspace[]): string {
  const here = workspaces.filter(
    (workspace) =>
      !workspace.isLocal &&
      sameRepository(workspace.repo, repo) &&
      workspace.repo.branch === repo.branch &&
      workspace.repo.directory === repo.directory,
  );
  const plain = workspaceId(repo);
  if (here.length > 0) return (here.find((workspace) => workspace.id === plain) ?? here[0]!).id;

  const taken = new Set(workspaces.map((workspace) => workspace.id));
  let id = plain;
  for (let copy = 2; taken.has(id); copy += 1) id = `${plain}~${copy}`;
  return id;
}
