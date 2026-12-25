"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { readBibtex, type Reference } from "@/lib/bibliography";

/** Takes BibTeX, pasted or from a file, and shows what it will add before adding it. */
export function BibliographyDialog({
  onAdd,
  onClose,
}: {
  onAdd: (references: Reference[]) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState("");
  const references = readBibtex(source);

  return (
    <Dialog
      title="References from BibTeX"
      subtitle="Zotero, Mendeley, EndNote and Google Scholar can all export it"
      onClose={onClose}
      wide
    >
      <div className="grid gap-3 text-[13.5px] text-[var(--fl-text)]">
        <p className="text-[var(--fl-muted)]">
          Write <code>[@key]</code> where you cite a source, then add the references here. Each one
          cited becomes a numbered note at the end.
        </p>
        <textarea
          aria-label="BibTeX"
          value={source}
          onChange={(event) => setSource(event.target.value)}
          placeholder="@article{smith2020, author = {…}, title = {…}, year = {2020}}"
          rows={7}
          spellCheck={false}
          className="fl-input h-auto py-2 font-mono text-[12.5px]"
        />
        <label className="text-[var(--fl-muted)]">
          Or choose a .bib file:{" "}
          <input
            type="file"
            accept=".bib,.txt"
            onChange={(event) => void event.target.files?.[0]?.text().then(setSource)}
          />
        </label>
        {source.trim() !== "" && (
          <div role="status">
            {references.length === 0
              ? "No references found in that. Each one starts like @article{key, …"
              : `${references.length} reference${references.length === 1 ? "" : "s"} found`}
          </div>
        )}
        {references.length > 0 && (
          <ul className="grid max-h-52 gap-1.5 overflow-auto rounded-lg border border-[var(--fl-border)] p-3">
            {references.map(({ key, text }) => (
              <li key={key}>
                <code>[@{key}]</code> {text.replace(/\*/g, "")}
              </li>
            ))}
          </ul>
        )}
        <div>
          <button
            type="button"
            disabled={references.length === 0}
            onClick={() => onAdd(references)}
            className="fl-btn fl-btn-primary"
          >
            Add to this note
          </button>
        </div>
      </div>
    </Dialog>
  );
}
