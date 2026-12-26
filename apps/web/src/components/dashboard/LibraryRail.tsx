"use client";

import { folderTrail, subfolders, type IndexEntry } from "@/lib/library";
import type { LibraryWorkspace } from "@/hooks/useLibrary";

/**
 * Notebooks and their folders, drawn as branches down the left.
 *
 * A folder shows what is inside it only while you are in it, so the number of
 * choices on screen stays about the same however large the repository grows:
 * the folders at the top, and the ones along the way to where you are.
 */
export function LibraryRail({
  workspaces,
  active,
  folder,
  onWorkspace,
  onFolder,
  onDisconnect,
  onConnect,
  connecting,
  tags,
  tag,
  onTag,
  showAllTags,
  onToggleTags,
}: {
  workspaces: LibraryWorkspace[];
  active: LibraryWorkspace | undefined;
  folder: string | null;
  onWorkspace: (slice: LibraryWorkspace) => void;
  onFolder: (next: string | null) => void;
  onDisconnect: (slice: LibraryWorkspace) => void;
  /** Absent while the first repository is being chosen in the page itself. */
  onConnect?: (() => void) | undefined;
  connecting: boolean;
  tags: { tag: string; count: number }[];
  tag: string | null;
  onTag: (next: string | null) => void;
  showAllTags: boolean;
  onToggleTags: () => void;
}) {
  const visibleTags = showAllTags ? tags : tags.slice(0, 8);
  const hiddenTags = tags.length - visibleTags.length;

  return (
    <div className="space-y-8">
      <nav aria-label="Notebooks and folders">
        <h2 className="mb-2 px-2 text-[13px] font-medium text-[var(--fl-muted)]">Notebooks</h2>
        <ul className="space-y-1">
          {workspaces.map((slice) => (
            <Notebook
              key={slice.workspace.id}
              slice={slice}
              selected={slice.workspace.id === active?.workspace.id}
              folder={folder}
              onOpen={() => onWorkspace(slice)}
              onFolder={onFolder}
              onDisconnect={() => onDisconnect(slice)}
            />
          ))}
        </ul>

        {onConnect && (
          <button
            type="button"
            onClick={onConnect}
            aria-expanded={connecting}
            className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[14px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M8 2.5v11M2.5 8h11" />
            </svg>
            Connect a repository
          </button>
        )}
      </nav>

      {tags.length > 0 && (
        <section aria-label="Tags">
          <h2 className="mb-2 px-2 text-[13px] font-medium text-[var(--fl-muted)]">Tags</h2>
          <div className="flex flex-wrap gap-x-1 gap-y-0.5">
            {visibleTags.map((item) => (
              <button
                key={item.tag}
                type="button"
                aria-pressed={tag === item.tag}
                onClick={() => onTag(tag === item.tag ? null : item.tag)}
                className={`max-w-full truncate rounded-lg px-2 py-1 text-[13px] transition-colors ${
                  tag === item.tag
                    ? "bg-[var(--fl-accent-soft)] font-medium text-[var(--fl-accent)]"
                    : "text-[var(--fl-muted)] hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
                }`}
              >
                #{item.tag} <span className="text-[12px] tabular-nums">{item.count}</span>
              </button>
            ))}
            {(hiddenTags > 0 || (showAllTags && tags.length > 8)) && (
              <button
                type="button"
                onClick={onToggleTags}
                className="rounded-lg px-2 py-1 text-[13px] text-[var(--fl-accent)] underline-offset-2 hover:underline"
              >
                {showAllTags ? "Fewer tags" : `${hiddenTags} more`}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Notebook({
  slice,
  selected,
  folder,
  onOpen,
  onFolder,
  onDisconnect,
}: {
  slice: LibraryWorkspace;
  selected: boolean;
  folder: string | null;
  onOpen: () => void;
  onFolder: (next: string | null) => void;
  onDisconnect: () => void;
}) {
  const { workspace, entries, pending, error } = slice;
  const { owner, repo, branch, directory } = workspace.repo;
  const where = workspace.isLocal
    ? "Only on this device"
    : `${owner}/${repo}@${branch}${directory ? `/${directory}` : ""}`;

  return (
    <li>
      <div className="group/notebook relative">
        <button
          type="button"
          aria-pressed={selected}
          aria-current={selected && folder === null ? "page" : undefined}
          title={where}
          onClick={onOpen}
          className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--fl-elevated)] ${
            workspace.isLocal ? "" : "pr-9"
          }`}
        >
          <span
            aria-hidden="true"
            className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 transition-colors ${
              selected
                ? "border-[var(--fl-accent)] bg-[var(--fl-accent)]"
                : "border-[var(--fl-border-strong)]"
            }`}
          />
          <span className="min-w-0 flex-1">
            <span
              className={`block truncate text-[14.5px] ${
                selected ? "font-semibold text-[var(--fl-text)]" : "text-[var(--fl-text)]"
              }`}
            >
              {workspace.name}
            </span>
            <span className="block truncate text-[12.5px] text-[var(--fl-muted)]">
              {entries.length.toLocaleString()} note{entries.length === 1 ? "" : "s"}
              {workspace.isLocal && " · not backed up"}
              {pending > 0 && ` · ${pending} waiting`}
            </span>
            {error && (
              <span className="mt-1 block text-[12.5px] text-[var(--fl-danger)]">{error}</span>
            )}
          </span>
        </button>

        {/* The on-device notebook has no repository to disconnect from, and is
            where notes go when there is nowhere else. */}
        {!workspace.isLocal && (
          <button
            type="button"
            aria-label={`Disconnect ${workspace.name}`}
            title={`Disconnect ${workspace.name} from this device`}
            onClick={onDisconnect}
            className="fl-on-hover absolute right-1.5 top-1.5 rounded-lg p-1.5 text-[var(--fl-muted)] transition hover:text-[var(--fl-danger)] group-hover/notebook:opacity-100"
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </div>

      {selected && (
        <div className="pl-[14px] [--fl-stem:1.875rem]">
          <Folders entries={entries} parent={null} folder={folder} onFolder={onFolder} />
        </div>
      )}
    </li>
  );
}

function Folders({
  entries,
  parent,
  folder,
  onFolder,
}: {
  entries: IndexEntry[];
  parent: string | null;
  folder: string | null;
  onFolder: (next: string | null) => void;
}) {
  const children = subfolders(entries, parent);
  if (children.length === 0) return null;
  const trail = new Set(folderTrail(folder).map((step) => step.path));

  return (
    <ul className="fl-twigs">
      {children.map((child) => {
        const along = trail.has(child.path);
        const here = child.path === folder;
        return (
          <li key={child.path} data-along={along ? "" : undefined}>
            <button
              type="button"
              aria-current={here ? "page" : undefined}
              title={child.path}
              onClick={() => onFolder(child.path)}
              className={`flex h-8 w-full items-center gap-2 rounded-lg pl-0.5 pr-2 text-left text-[13.5px] transition-colors ${
                here
                  ? "font-medium text-[var(--fl-text)]"
                  : along
                    ? "text-[var(--fl-text)]"
                    : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full border-[1.5px] ${
                  here
                    ? "border-[var(--fl-accent)] bg-[var(--fl-accent)]"
                    : along
                      ? "border-[var(--fl-accent)]"
                      : "border-[var(--fl-border-strong)]"
                }`}
              />
              <span className="min-w-0 flex-1 truncate">{child.name}</span>
              <span className="shrink-0 text-[12px] tabular-nums text-[var(--fl-muted)]">
                {child.count}
              </span>
            </button>
            {along && (
              <div className="pl-[5px] [--fl-stem:0.75rem]">
                <Folders
                  entries={entries}
                  parent={child.path}
                  folder={folder}
                  onFolder={onFolder}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
