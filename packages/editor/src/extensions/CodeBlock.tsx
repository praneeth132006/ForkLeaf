"use client";

import { QueryResult, type QueryBridge } from "./QueryResult";
import React, { useState } from "react";
import {
  CodeBlockLowlight,
  type CodeBlockLowlightOptions,
} from "@tiptap/extension-code-block-lowlight";
import {
  ReactNodeViewRenderer,
  NodeViewContent,
  NodeViewWrapper,
  type NodeViewProps,
} from "@tiptap/react";
import { all, createLowlight } from "lowlight";
import {
  MAX_INPUT,
  OUTPUT_LANGUAGE,
  formatOutput,
  isOutput,
  ranOutOfInput,
  readsInput,
  runnerFor,
} from "@forkleaf/markdown-engine";
import { CODE_LANGUAGES, GRAMMAR_ALIASES, canonicalLanguage, detectLanguage } from "../languages";

/**
 * Code blocks in the rich editor: syntax-highlighted, with the language on the
 * block itself rather than buried in the markdown source.
 *
 * The rendered preview has highlighted code for every language lowlight knows.
 * The editing surface used to have neither colour nor any way to say what
 * language a block was in — you had to switch to source view and type it after
 * the opening fence, which is not discoverable at all.
 *
 * The language lives in the `language` attribute, which is exactly what
 * tiptap-markdown writes after the ``` fence, so a block labelled here is
 * labelled on GitHub too.
 *
 * Blocks in a language something can interpret also carry a Run button. What
 * comes back is written into a plain fenced block underneath — see
 * `runnable.ts` for why the result is ordinary markdown rather than a node of
 * its own.
 */

// The full language set, matching what the preview renders with. `common` is
// 37 languages and quietly leaves anything outside it flat and grey.
const lowlight = createLowlight(all);

lowlight.registerAlias(GRAMMAR_ALIASES);

type Highlighted = ReturnType<typeof lowlight.highlight>;

/** How many blocks' colours to keep. More than any one note is likely to hold. */
const REMEMBERED = 1000;
const highlighted = new Map<string, Highlighted>();

/**
 * Colours a block, once.
 *
 * Tiptap re-colours every code block in the note on each keystroke inside any
 * of them, so the answers are kept: only the block being typed in is new.
 */
function highlight(language: string, code: string): Highlighted {
  const key = `${language}\n${code}`;
  const known = highlighted.get(key);
  if (known) return known;

  const result = lowlight.highlight(language, code);
  if (highlighted.size >= REMEMBERED) highlighted.delete(highlighted.keys().next().value!);
  highlighted.set(key, result);
  return result;
}

/**
 * The highlighter the editor uses.
 *
 * lowlight's own guess for a block with no language is to run all 192 grammars
 * over it and keep the best score: some eight hundred times the work of
 * running the right one, for an answer that is often wrong. A note of a hundred
 * unlabelled commands spent about a second on it. This asks the same detector
 * a paste does, and leaves a block it cannot place as plain text.
 */
const highlighter = {
  ...lowlight,
  highlight,
  highlightAuto: (code: string) => highlight(detectLanguage(code) || "plaintext", code),
};

function CodeBlockView({ node, updateAttributes, editor, getPos, extension }: NodeViewProps) {
  const options = extension.options as {
    runner: () => RunBridge | undefined;
    query: () => QueryBridge | undefined;
  };
  const access = options.runner();
  const query = options.query();
  const signedOut = access?.signedIn === false;
  const language = (node.attrs.language as string) ?? "";
  const [copied, setCopied] = useState(false);
  const [running, setRunning] = useState(false);

  /**
   * Why a run could not be attempted — rate limited, signed out, no sandbox.
   *
   * Kept out of the note on purpose. A block that ran and failed is a result
   * worth recording; the app declining to run it is not something the reader
   * should find committed in their notes a year later.
   */
  const [problem, setProblem] = useState<string | null>(null);

  /**
   * What the program reads while it runs — the answers to its questions.
   *
   * Kept beside the block, not written into the note: it is usually a name or
   * a test number, and saving it would make every run's answers part of the
   * document.
   */
  const [input, setInput] = useState("");
  const [inputOpen, setInputOpen] = useState(false);

  /**
   * Whether the language menu has its choices in it yet.
   *
   * Nearly forty entries in every block's menu was most of the page in a long
   * technical note — twenty thousand elements, built before the note could be
   * shown, for menus nobody opened. They go in when somebody reaches for one.
   */
  const [menuReady, setMenuReady] = useState(false);
  const fillMenu = () => setMenuReady(true);

  const runner = runnerFor(language);

  // `py` shows as Python. A block tagged with something the list leaves out
  // keeps its own tag in the picker, so opening it cannot silently retag it.
  const selected = canonicalLanguage(language);
  const listed = CODE_LANGUAGES.find(({ id }) => id === selected);
  const unlisted = selected !== "" && !listed;

  /**
   * Puts the caret in the code when the click lands on the block's padding
   * rather than on a character.
   *
   * An empty code block is *all* padding — there is no text to aim at — so
   * clicking one did nothing whatsoever: ProseMirror could not resolve a
   * position, the editor never took focus, and the next keystroke went to the
   * page instead of into the block. It read as a block that swallowed clicks
   * and then quietly disappeared.
   */
  const focusCode = (event: React.MouseEvent<HTMLPreElement>) => {
    if ((event.target as HTMLElement).closest("code")) return;

    const pos = typeof getPos === "function" ? getPos() : null;
    if (typeof pos !== "number") return;

    event.preventDefault();
    // The last position inside this node, so clicking below the final line
    // lands at the end of the code rather than at the start of it.
    editor
      .chain()
      .focus()
      .setTextSelection(pos + node.nodeSize - 1)
      .run();
  };

  /**
   * Puts a run's result in a fenced block directly under this one.
   *
   * Replaces the previous result rather than stacking a new block under it:
   * a runbook re-run five times should read as what it does now, not as an
   * archive of every time somebody pressed the button. The history of those
   * runs is in the commits, which is where history belongs.
   */
  const writeOutput = (text: string) => {
    const pos = typeof getPos === "function" ? getPos() : null;
    if (typeof pos !== "number") return;

    const { state, view } = editor;
    const after = pos + node.nodeSize;
    // Read fresh rather than from a closure: the document may have been
    // edited while the sandbox was working.
    const next = after <= state.doc.content.size ? state.doc.resolve(after).nodeAfter : null;

    const block = node.type.create(
      { language: OUTPUT_LANGUAGE },
      text ? state.schema.text(text) : null,
    );

    const replacing = next && next.type === node.type && isOutput(next.attrs.language as string);

    view.dispatch(
      replacing
        ? state.tr.replaceWith(after, after + next.nodeSize, block)
        : state.tr.insert(after, block),
    );
  };

  const run = async () => {
    if (!runner || running) return;

    // A program that asks for input and gets none reads end-of-file and stops.
    // Asking for the answers first beats showing that error.
    if (!inputOpen && !input && readsInput(language, node.textContent)) {
      setInputOpen(true);
      setProblem(
        "This program reads input. Type what it should read under Program input — one answer per line — then press Run.",
      );
      return;
    }

    setRunning(true);
    setProblem(null);

    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          language,
          code: node.textContent,
          // A last answer without a newline is still an answer: `read` in a
          // shell reports failure on a final line that never ends.
          stdin: input && !input.endsWith("\n") ? `${input}\n` : input,
        }),
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setProblem(body?.error?.message ?? "That block could not be run.");
        return;
      }

      writeOutput(formatOutput(body));

      if (!input && ranOutOfInput(body)) {
        setInputOpen(true);
        setProblem(
          "The program stopped because it was waiting for input. Add it under Program input and run again.",
        );
      }
    } catch {
      // Offline, or the request never arrived. Nothing ran, so nothing is
      // written down.
      setProblem("Could not reach the server. Nothing was run.");
    } finally {
      setRunning(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(node.textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be refused; the selection still works.
    }
  };

  return (
    <NodeViewWrapper className="fl-code-node">
      {/* contentEditable={false} keeps ProseMirror from treating the toolbar as
          part of the document — without it the caret can land in the select. */}
      <div contentEditable={false} className="fl-code-head">
        <select
          value={selected}
          onChange={(event) => updateAttributes({ language: event.target.value })}
          onPointerEnter={fillMenu}
          onPointerDown={fillMenu}
          onFocus={fillMenu}
          aria-label="Code language"
          title="Set the language for syntax highlighting"
          className="fl-code-lang"
        >
          <option value="">Plain text</option>
          {unlisted && <option value={selected}>{selected}</option>}
          {(menuReady ? CODE_LANGUAGES : listed ? [listed] : []).map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>

        <div className="fl-code-actions">
          {runner && (
            <button
              type="button"
              onClick={signedOut ? access.signIn : run}
              disabled={running}
              className="fl-code-run"
              title={
                signedOut
                  ? "Code runs on a machine kept for signed-in people. Sign in with GitHub to use it."
                  : `Run this ${runner.label} block in a throwaway virtual machine — not on your own computer. It has internet access, and is destroyed when the run finishes.`
              }
            >
              {signedOut ? "Sign in to run" : running ? "Running…" : "Run"}
            </button>
          )}

          {runner && !signedOut && (
            <button
              type="button"
              onClick={() => setInputOpen((open) => !open)}
              aria-expanded={inputOpen}
              className="fl-code-copy"
              title="What the program reads while it runs — for input(), read or stdin"
            >
              {input ? "Input ✓" : "Input"}
            </button>
          )}

          <button type="button" onClick={copy} className="fl-code-copy">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {problem && (
        <div contentEditable={false} className="fl-code-problem" role="status">
          {problem}
        </div>
      )}

      {runner && inputOpen && (
        <div contentEditable={false} className="border-b border-[var(--fl-border)] px-3 py-2">
          <label className="flex flex-col gap-1 text-[12px] text-[var(--fl-muted)]">
            <span>
              <strong className="font-medium text-[var(--fl-text)]">Program input</strong> — what
              the program reads while it runs, one answer per line
            </span>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value.slice(0, MAX_INPUT))}
              rows={3}
              spellCheck={false}
              placeholder={"Ada\n42"}
              className="w-full resize-y rounded-md border border-[var(--fl-border)] bg-[var(--fl-bg)] px-2 py-1.5 font-mono text-[12.5px] text-[var(--fl-text)] outline-none focus:border-[var(--fl-accent)]"
            />
          </label>
        </div>
      )}

      <pre spellCheck={false} onMouseDown={focusCode}>
        <NodeViewContent<"code">
          as="code"
          className={language ? `language-${language}` : undefined}
        />
      </pre>

      {query && language.toLowerCase() === "dataview" && (
        <QueryResult query={node.textContent} bridge={query} />
      )}
    </NodeViewWrapper>
  );
}

/** Who may run a block: the sandbox needs an account, so signed out it offers that instead. */
export interface RunBridge {
  signedIn: boolean;
  signIn: () => void;
}

export const CodeBlock = CodeBlockLowlight.extend<
  CodeBlockLowlightOptions & {
    runner: () => RunBridge | undefined;
    query: () => QueryBridge | undefined;
  }
>({
  addOptions() {
    return { ...this.parent!(), runner: () => undefined, query: () => undefined };
  },
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
}).configure({ lowlight: highlighter, HTMLAttributes: { class: "fl-code-block" } });
