"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { readBibtex, readDoi, type Reference } from "@/lib/bibliography";

/** Takes BibTeX, pasted, from a file or found by DOI, and shows what it will add before adding it. */
export function BibliographyDialog({
  lookUp,
  onAdd,
  onClose,
}: {
  /** Finds a reference by its DOI. Absent when nothing may be asked for. */
  lookUp?: (doi: string) => Promise<{ bibtex: string }>;
  onAdd: (references: Reference[]) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState("");
  const references = readBibtex(source);
  const [doi, setDoi] = useState("");
  const [looking, setLooking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const find = async () => {
    const wanted = readDoi(doi);
    if (!lookUp || looking) return;
    if (!wanted) {
      setProblem("A DOI looks like 10.1038/nature12373. It is usually on a paper's first page.");
      return;
    }
    setLooking(true);
    setProblem(null);
    try {
      const { bibtex } = await lookUp(wanted);
      setSource((before) => [before.trim(), bibtex].filter(Boolean).join("\n\n"));
      setDoi("");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That could not be looked up.");
    } finally {
      setLooking(false);
    }
  };

  return (
    <Dialog
      title="Add references"
      subtitle="From BibTeX, which Zotero, Mendeley and EndNote export, or by DOI"
      onClose={onClose}
      wide
    >
      <div className="grid gap-3 text-[13.5px] text-[var(--fl-text)]">
        <p className="text-[var(--fl-muted)]">
          Write <code>[@key]</code> where you cite a source, then add the references here. Each one
          cited becomes a numbered note at the end.
        </p>
        {lookUp && (
          <form
            className="grid gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              void find();
            }}
          >
            <label htmlFor="fl-doi">Look one up by its DOI</label>
            <div className="flex gap-2">
              <input
                id="fl-doi"
                value={doi}
                onChange={(event) => setDoi(event.target.value)}
                placeholder="10.1038/nature12373"
                className="fl-input min-w-0 flex-1"
              />
              <button
                type="submit"
                disabled={looking || !doi.trim()}
                className="fl-btn fl-btn-ghost"
              >
                {looking ? "Looking…" : "Look up"}
              </button>
            </div>
            <p className="text-[12px] text-[var(--fl-muted)]">
              Our server asks doi.org. It is sent the DOI and nothing about you or your note.
            </p>
            {problem && (
              <p role="alert" className="text-[var(--fl-danger)]">
                {problem}
              </p>
            )}
          </form>
        )}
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
