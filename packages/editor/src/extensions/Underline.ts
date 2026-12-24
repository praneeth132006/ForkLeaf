import TiptapUnderline from "@tiptap/extension-underline";

/**
 * Underlining, written to the file as `<u>text</u>`.
 *
 * Markdown has no syntax for it, and the editor used to have it by accident:
 * the starter kit registers the mark, so a paste from a web page came in
 * underlined with no button to take it off — and the serialiser, having no
 * markdown for it, dropped it without a word on save. `<u>` is the form
 * GitHub and Obsidian both render.
 */

interface InlineToken {
  markup: string;
}

/** The part of markdown-it's inline state this rule uses. */
interface InlineState {
  src: string;
  pos: number;
  posMax: number;
  push: (type: string, tag: string, nesting: number) => InlineToken;
  md: {
    inline: {
      skipToken: (state: InlineState) => void;
      tokenize: (state: InlineState) => void;
    };
  };
}

interface MarkdownIt {
  inline: {
    ruler: {
      push: (name: string, rule: (state: InlineState, silent: boolean) => boolean) => void;
    };
  };
}

const OPEN = "<u>";
const CLOSE = "</u>";

/**
 * Reads `<u>…</u>` and nothing else.
 *
 * The parser runs with HTML off because note content is untrusted, so exactly
 * one bare tag is recognised, with no attributes. Walking token by token to
 * the closing tag is what leaves a `</u>` inside a code span as code. An
 * unclosed tag stays the text it was written as.
 */
function underlineRule(state: InlineState, silent: boolean): boolean {
  const start = state.pos;
  const max = state.posMax;
  if (!state.src.startsWith(OPEN, start)) return false;

  state.pos = start + OPEN.length;
  let end = -1;
  while (state.pos < max) {
    if (state.src.startsWith(CLOSE, state.pos)) {
      end = state.pos;
      break;
    }
    state.md.inline.skipToken(state);
  }
  state.pos = start;
  if (end <= start + OPEN.length || end + CLOSE.length > max) return false;

  if (!silent) {
    state.pos = start + OPEN.length;
    state.posMax = end;
    state.push("underline_open", "u", 1).markup = OPEN;
    state.md.inline.tokenize(state);
    state.push("underline_close", "u", -1).markup = CLOSE;
  }
  state.pos = end + CLOSE.length;
  state.posMax = max;
  return true;
}

/** Parsers already taught the rule: `setup` runs again on every parse. */
const taught = new WeakSet<object>();

export const Underline = TiptapUnderline.extend({
  addStorage() {
    return {
      ...this.parent?.(),
      markdown: {
        serialize: {
          open: OPEN,
          close: CLOSE,
          mixable: true,
          expelEnclosingWhitespace: true,
        },
        parse: {
          setup(markdownit: MarkdownIt) {
            if (taught.has(markdownit)) return;
            taught.add(markdownit);
            markdownit.inline.ruler.push("underline", underlineRule);
          },
        },
      },
    };
  },
});
