"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { LONG_LINK, packNote, type SharedNote } from "@/lib/read-link";

/** Makes a link that holds the note, for reading without an account. */
export function ReadLinkDialog({ note, onClose }: { note: SharedNote; onClose: () => void }) {
  // The note as it was when this opened: that is what the link will hold.
  const [shared] = useState(note);
  const [link, setLink] = useState<string | null | undefined>(undefined);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  useEffect(() => {
    let gone = false;
    void packNote(shared)
      .then((hash) => {
        if (!gone) setLink(hash && `${window.location.origin}/read${hash}`);
      })
      .catch(() => {
        if (!gone) setLink(null);
      });
    return () => {
      gone = true;
    };
  }, [shared]);

  return (
    <Dialog
      title="A link anyone can read"
      subtitle="No account needed, and nothing is uploaded: the note is inside the link"
      onClose={onClose}
    >
      <div className="grid gap-3 text-[13.5px] text-[var(--fl-text)]">
        {link === undefined ? (
          <p role="status">Making the link…</p>
        ) : link === null ? (
          <p role="alert">
            This note is too long to fit in a link. Export it as a file, or publish it as a page.
          </p>
        ) : (
          <>
            <ul className="list-disc space-y-1 pl-5">
              <li>It shows the note as it is now. Later changes are not in it.</li>
              <li>
                Anyone who has the link can read it, and it cannot be taken back once it is sent.
              </li>
              <li>Pictures are left out, and links to other notes do not open.</li>
              {link.length > LONG_LINK && (
                <li>
                  The link is {link.length.toLocaleString()} characters long. Some chat and mail
                  programs cut long links, so try it after sending.
                </li>
              )}
            </ul>
            <input
              readOnly
              aria-label="Link"
              value={link}
              onFocus={(event) => event.target.select()}
              className="fl-input font-mono text-[12px]"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="fl-btn fl-btn-primary"
                onClick={() =>
                  void navigator.clipboard.writeText(link).then(
                    () => setCopied("yes"),
                    () => setCopied("no"),
                  )
                }
              >
                Copy link
              </button>
              <a href={link} target="_blank" rel="noreferrer" className="fl-btn fl-btn-ghost">
                See it
              </a>
              <span role="status" className="text-[var(--fl-muted)]">
                {copied === "yes" && "Copied."}
                {copied === "no" && "Could not copy. Select the link and copy it yourself."}
              </span>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
