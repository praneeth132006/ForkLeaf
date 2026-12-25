"use client";

import { markdownToCopy } from "@/lib/copy-markdown";
import { useMemo, useState } from "react";
import type { ExportFormat, Note, Workspace } from "@forkleaf/types";
import {
  EXPORT_FORMATS,
  exportNote,
  printToPdf,
  downloadResult,
  exportWorkspace,
  toBodyHtml,
  toPlainText,
} from "@forkleaf/exporter";
import { deriveTitle } from "@forkleaf/markdown-engine";
import { Dialog } from "./Dialog";
import { remotePictures } from "@/lib/remote-pictures";
import { exportImageResolver } from "@/lib/export-images";
import { track } from "@/lib/firebase/analytics";

export interface ExportDialogProps {
  note: Note;
  /** The note as stored is encrypted. */
  sealed?: boolean;
  /** Its words, when it is unlocked here. */
  readable?: Note | null;
  /** Where the note lives, which is how its images are found. */
  workspace: Workspace | null;
  /** Object URLs for assets held on this device, keyed by repository path. */
  assetUrls: Readonly<Record<string, string>>;
  /** Loads every note in the workspace, for the "export everything" option. */
  loadAllNotes: () => Promise<Note[]>;
  onClose: () => void;
}

/**
 * Export.
 *
 * Everything is produced in the browser — the note is never uploaded anywhere
 * to be converted, which is both faster and means a private note stays private.
 */
export function ExportDialog({
  note: stored,
  sealed = false,
  readable = null,
  workspace,
  assetUrls,
  loadAllNotes,
  onClose,
}: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [includeFrontmatter, setIncludeFrontmatter] = useState(false);
  const [renderDiagrams, setRenderDiagrams] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [asReadable, setAsReadable] = useState(readable !== null);
  const note = asReadable && readable ? readable : stored;
  const elsewhere = useMemo(() => remotePictures(note.content).length > 0, [note.content]);
  const [withRemote, setWithRemote] = useState(true);
  const [copied, setCopied] = useState<"markdown" | "formatted" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = deriveTitle(note.content, note.frontmatter.title, note.path);

  const run = async (scope: "note" | "workspace") => {
    setBusy(true);
    setError(null);

    try {
      const options = { format, title, includeFrontmatter, renderDiagrams, theme };
      // Images are inlined as data URLs, so what leaves carries its pictures.
      const images = exportImageResolver(workspace, note.path, assetUrls, withRemote);

      if (scope === "workspace") {
        // PDF and DOCX cannot be produced in bulk without a print dialog per
        // file, so bulk export offers the text-based formats.
        const bulkFormat =
          format === "pdf" || format === "docx" || format === "json" ? "md" : format;
        const notes = await loadAllNotes();
        if (notes.length === 0) throw new Error("There are no notes to export yet.");

        downloadResult(
          await exportWorkspace(notes, bulkFormat, options, (each) =>
            exportImageResolver(workspace, each.path, assetUrls),
          ),
        );
        track("note_exported", { format: bulkFormat, scope, count: notes.length });
      } else if (format === "pdf") {
        // Goes through the browser's print pipeline so the PDF has real,
        // selectable text rather than a rasterised page.
        await printToPdf(note, options, images);
        // The browser owns the print dialog; completion cannot be observed.
        track("note_print_opened", { format, scope });
      } else {
        downloadResult(await exportNote(note, options, images));
        track("note_exported", { format, scope, count: 1 });
      }

      if (format !== "pdf" || scope === "workspace") onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  /** For an email or a Word file: headings, tables and links as they look. */
  const copyFormatted = async () => {
    const options = { format: "html" as const, title, includeFrontmatter: false, theme };
    const images = exportImageResolver(workspace, note.path, assetUrls, withRemote);
    const html = toBodyHtml(note.content, {}, { ...options, renderDiagrams }, images);
    // Handed over as a promise: Safari allows the clipboard only while the
    // click is being answered, and this takes longer than that.
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": html.then((body) => new Blob([body], { type: "text/html" })),
        "text/plain": new Blob([toPlainText(note.content)], { type: "text/plain" }),
      }),
    ]);
  };
  const said = (what: "markdown" | "formatted", copying: Promise<void>) =>
    void copying.then(
      () => setCopied(what),
      () => setError("The clipboard could not be written to from this page."),
    );

  return (
    <Dialog title="Export" onClose={onClose}>
      {sealed && !readable && (
        <p role="note" className="mb-4 text-[13px] leading-relaxed text-[var(--fl-text)]">
          This note is locked, so what you export is its sealed text. Unlock it first to export its
          words.
        </p>
      )}
      {readable && (
        <fieldset className="mb-4 space-y-1.5 text-[13px] text-[var(--fl-text)]">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--fl-muted)]">
            This note is encrypted
          </legend>
          {[
            { value: true, label: "Readable — anyone who gets the file can read it" },
            { value: false, label: "Sealed — only the passphrase opens it" },
          ].map((option) => (
            <label key={option.label} className="flex items-center gap-2">
              <input
                type="radio"
                name="protection"
                checked={asReadable === option.value}
                onChange={() => setAsReadable(option.value)}
                className="accent-[var(--fl-accent)]"
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="mb-4">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--fl-muted)]">
          Format
        </legend>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {EXPORT_FORMATS.map((option) => (
            <label
              key={option.format}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 transition ${
                format === option.format
                  ? "border-[var(--fl-accent)] bg-[var(--fl-accent)]/8"
                  : "border-[var(--fl-border)] hover:border-[var(--fl-muted)]"
              }`}
            >
              <input
                type="radio"
                name="format"
                value={option.format}
                checked={format === option.format}
                onChange={() => setFormat(option.format)}
                className="mt-0.5 accent-[var(--fl-accent)]"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-[var(--fl-text)]">
                  {option.label}
                </span>
                <span className="block text-xs leading-snug text-[var(--fl-muted)]">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mb-4 space-y-2">
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--fl-muted)]">
          Options
        </legend>

        <Toggle
          checked={renderDiagrams}
          onChange={setRenderDiagrams}
          label="Render diagrams as images"
          hint="Otherwise they stay as Mermaid code"
        />
        <Toggle
          checked={includeFrontmatter}
          onChange={setIncludeFrontmatter}
          label="Include properties"
          hint="Writes the YAML block at the top"
        />

        {elsewhere && format !== "md" && format !== "json" && (
          <Toggle
            checked={withRemote}
            onChange={setWithRemote}
            label="Include pictures from other sites"
            hint="They are fetched from those sites each time the file is opened"
          />
        )}

        {(format === "html" || format === "pdf") && (
          <label className="flex items-center gap-2 text-sm text-[var(--fl-text)]">
            <span className="flex-1">Theme</span>
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value as "light" | "dark")}
              className="rounded-md border border-[var(--fl-border)] bg-[var(--fl-surface)] px-2 py-1 text-sm"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        )}
      </fieldset>

      {format === "pdf" && (
        <p className="mb-3 rounded-md bg-[var(--fl-elevated)] p-2 text-xs leading-snug text-[var(--fl-muted)]">
          PDF opens your browser&apos;s print dialog — choose “Save as PDF” there. This keeps the
          text selectable and searchable.
        </p>
      )}

      {error && (
        <p role="alert" className="mb-3 text-sm text-[var(--fl-danger)]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run("note")}
          className="flex-1 rounded-md bg-[var(--fl-accent)] px-4 py-2 text-sm font-semibold text-[var(--fl-accent-contrast)] hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Working…" : "Export this note"}
        </button>
        <button
          type="button"
          onClick={() => said("markdown", navigator.clipboard.writeText(markdownToCopy(note)))}
          className="rounded-md border border-[var(--fl-border)] px-4 py-2 text-sm text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
        >
          {copied === "markdown" ? "Copied" : "Copy as Markdown"}
        </button>
        <button
          type="button"
          onClick={() => said("formatted", copyFormatted())}
          title="Paste into an email, Word or Google Docs with the headings and tables kept"
          className="rounded-md border border-[var(--fl-border)] px-4 py-2 text-sm text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
        >
          {copied === "formatted" ? "Copied" : "Copy with formatting"}
        </button>
        <button
          type="button"
          hidden={typeof navigator === "undefined" || typeof navigator.share !== "function"}
          onClick={() => {
            setError(null);
            navigator.share({ title, text: toPlainText(note.content) }).catch((reason: unknown) => {
              // Closing the list of apps is not a failure.
              if ((reason as Error)?.name !== "AbortError")
                setError("This browser would not share the note.");
            });
          }}
          title="Send the words of this note to another app"
          className="rounded-md border border-[var(--fl-border)] px-4 py-2 text-sm text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
        >
          Share as text…
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run("workspace")}
          title="Download every note in this workspace as a .zip"
          className="rounded-md border border-[var(--fl-border)] px-4 py-2 text-sm text-[var(--fl-text)] hover:bg-[var(--fl-elevated)] disabled:opacity-50"
        >
          All notes (.zip)
        </button>
      </div>
    </Dialog>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 accent-[var(--fl-accent)]"
      />
      <span>
        <span className="block text-sm text-[var(--fl-text)]">{label}</span>
        <span className="block text-xs text-[var(--fl-muted)]">{hint}</span>
      </span>
    </label>
  );
}
