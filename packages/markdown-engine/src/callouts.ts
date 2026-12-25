import { visit } from "unist-util-visit";
import type { Blockquote, Paragraph, PhrasingContent, Root } from "mdast";
import { extractWikilinks, maskCode } from "./wikilinks";

/**
 * Two things Obsidian and GitHub writers type that markdown has no name for:
 * callouts (`> [!warning] Mind the gap`) and comments (`%% not for readers %%`).
 */

export type CalloutTone = "note" | "tip" | "warning" | "danger" | "question" | "quote";

/** Every kind Obsidian and GitHub know, by the look it shares. */
const TONES: Record<string, CalloutTone> = {
  tip: "tip",
  hint: "tip",
  success: "tip",
  check: "tip",
  done: "tip",
  warning: "warning",
  caution: "warning",
  attention: "warning",
  danger: "danger",
  error: "danger",
  bug: "danger",
  failure: "danger",
  fail: "danger",
  missing: "danger",
  question: "question",
  help: "question",
  faq: "question",
  quote: "quote",
  cite: "quote",
};

export interface Callout {
  tone: CalloutTone;
  /** What it says at the top: the title typed, or the kind itself. */
  title: string;
  /** `-` starts folded, `+` starts open, and null does not fold. */
  fold: "-" | "+" | null;
  /** How much of the line is the marker, spaces included. */
  marker: number;
}

/** Reads the first line of a quote, or null when it is only a quote. */
export function readCallout(line: string): Callout | null {
  const found = /^\[!([\w-]+)\]([+-]?)[ \t]*/.exec(line);
  if (!found) return null;
  const kind = found[1]!.toLowerCase();
  const title = line.slice(found[0].length).split("\n")[0]!.trim();
  return {
    tone: TONES[kind] ?? "note",
    title: title || kind[0]!.toUpperCase() + kind.slice(1).replace(/-/g, " "),
    fold: (found[2] || null) as Callout["fold"],
    marker: found[0].length,
  };
}

/** remark plugin: a callout becomes a box with a title. Runs after the line-break pass. */
export function remarkCallouts(options: { open?: boolean } = {}) {
  return (tree: Root) => {
    visit(tree, "blockquote", (node: Blockquote) => {
      const first = node.children[0];
      const text = first?.type === "paragraph" ? first.children[0] : undefined;
      if (first?.type !== "paragraph" || text?.type !== "text") return;
      const callout = readCallout(text.value);
      if (!callout) return;

      const end = first.children.findIndex((child) => child.type === "break");
      const line: PhrasingContent[] = first.children.slice(0, end === -1 ? undefined : end);
      const rest = end === -1 ? [] : first.children.slice(end + 1);
      const words = text.value.slice(callout.marker);
      line[0] = { type: "text", value: words || (line.length === 1 ? callout.title : "") };

      const title: Paragraph = {
        type: "paragraph",
        children: line,
        data: {
          hName: callout.fold ? "summary" : "p",
          hProperties: { className: ["fl-callout-title"] },
        },
      };
      node.children = [
        title,
        ...(rest.length > 0 ? [{ type: "paragraph", children: rest } as Paragraph] : []),
        ...node.children.slice(1),
      ];
      node.data = {
        hName: callout.fold ? "details" : "div",
        hProperties: {
          className: ["fl-callout", `fl-callout-${callout.tone}`],
          ...(callout.fold && (callout.fold === "+" || options.open) ? { open: true } : {}),
        },
      };
    });
  };
}

/**
 * Takes out `%% comments %%`, which are for the writer and not the reader.
 *
 * The line breaks inside one stay, so nothing below it changes line. Code is
 * left alone — Mermaid's own comments look the same — and so is `100%%`, where
 * no space comes before.
 */
export function hideComments(markdown: string): string {
  if (!markdown.includes("%%")) return markdown;
  let result = "";
  let from = 0;
  for (const match of maskCode(markdown).matchAll(/(?<![^\s([>])%%(?!%)[\s\S]*?%%/g)) {
    result += markdown.slice(from, match.index) + match[0].replace(/[^\n]/g, "");
    from = match.index + match[0].length;
  }
  return result + markdown.slice(from);
}

/** `[[notes/plan|the plan]]` as "the plan", for a file with no notebook around it. */
export function linksAsWords(markdown: string): string {
  let result = "";
  let from = 0;
  for (const link of extractWikilinks(markdown)) {
    result += markdown.slice(from, link.start) + link.label;
    from = link.end;
  }
  return result + markdown.slice(from);
}
