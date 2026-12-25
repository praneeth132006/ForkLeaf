"use client";

import { useState } from "react";

export interface RemotePicturesBarProps {
  hosts: readonly string[];
  count: number;
  onShow: () => void;
  onAlways: () => void;
  /** Absent when copies cannot be fetched, which needs a sign-in. */
  onSaveCopies?: () => Promise<void>;
}

/** Asks before a note's pictures are fetched from other sites. */
export function RemotePicturesBar({
  hosts,
  count,
  onShow,
  onAlways,
  onSaveCopies,
}: RemotePicturesBarProps) {
  const [saving, setSaving] = useState(false);
  const from = hosts.length > 2 ? `${hosts.length} other sites` : hosts.join(" and ");

  return (
    <div
      role="region"
      aria-label="Pictures from other sites"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--fl-border)] bg-[var(--fl-elevated)] px-4 py-2 text-[13px] text-[var(--fl-text)]"
    >
      <span className="min-w-[14rem] flex-1">
        {count === 1 ? "1 picture is" : `${count} pictures are`} on {from}. Showing{" "}
        {count === 1 ? "it" : "them"} tells {hosts.length === 1 ? "that site" : "those sites"} you
        opened this note.
      </span>
      <span className="flex flex-wrap gap-2">
        <button type="button" onClick={onShow} className="fl-btn fl-btn-ghost !py-1.5 !text-[13px]">
          Show
        </button>
        {onSaveCopies && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void onSaveCopies().finally(() => setSaving(false));
            }}
            className="fl-btn fl-btn-ghost !py-1.5 !text-[13px]"
          >
            {saving ? "Saving…" : "Save copies in the notebook"}
          </button>
        )}
        <button
          type="button"
          onClick={onAlways}
          className="fl-btn !px-2 !py-1.5 !text-[13px] underline"
        >
          Always show pictures
        </button>
      </span>
    </div>
  );
}
