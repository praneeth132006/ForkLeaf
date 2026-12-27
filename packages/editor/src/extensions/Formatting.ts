import { PasteRule } from "@tiptap/core";
import type { MarkType } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";

/**
 * The usual formatting, with inline code that keeps its own backticks.
 *
 * Pasted text with something between backticks becomes code, and the backticks
 * go. That also ran on text that already was code, so a copied
 * `` var x = `name`; `` lost the two characters that made it a template string.
 */
export const Formatting = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) =>
      extension.name === "code"
        ? extension.extend({
            addPasteRules() {
              const { type } = this as unknown as { type: MarkType };
              return (this.parent?.() ?? []).map(
                (rule) =>
                  new PasteRule({
                    find: rule.find,
                    handler: (props) => {
                      const { from, to } = props.range;
                      if (props.state.doc.rangeHasMark(from, to, type)) return;
                      return rule.handler(props);
                    },
                  }),
              );
            },
          })
        : extension,
    );
  },
});
