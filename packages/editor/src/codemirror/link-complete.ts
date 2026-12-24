import type { CompletionContext, CompletionResult } from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import type { LinkBridge } from "../links";
import { readLinkQuery, suggestLinks } from "../link-suggest";

/** Offers notes after `[[`, headings after `[[Note#` and tags after `#`. */
export function linkCompletionSource(getBridge: () => LinkBridge | undefined) {
  return (context: CompletionContext): CompletionResult | null => {
    const line = context.state.doc.lineAt(context.pos);
    const query = readLinkQuery(line.text.slice(0, context.pos - line.from));
    if (!query) return null;
    // `[[ -f file ]]` is a test in a shell script, not a link.
    if (/code/i.test(syntaxTree(context.state).resolveInner(context.pos, -1).name)) return null;

    const suggestions = suggestLinks(query, getBridge());
    if (suggestions.length === 0) return null;
    return {
      from: line.from + query.from,
      filter: false,
      options: suggestions.map((item, index) => ({
        label: item.label,
        detail: item.detail,
        type: "text",
        boost: -index,
        apply: (view, _completion, from, to) => {
          let end = to;
          let insert = item.insert;
          if (query.kind !== "tag") {
            // The editor closes brackets as they are typed; use those.
            const after = view.state.sliceDoc(to, to + 2);
            end += after === "]]" ? 2 : after.startsWith("]") ? 1 : 0;
            insert += "]]";
          }
          view.dispatch({
            changes: { from, to: end, insert },
            selection: { anchor: from + insert.length },
            userEvent: "input.complete",
          });
        },
      })),
    };
  };
}
