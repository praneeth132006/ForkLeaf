/**
 * Which toolbar buttons fit.
 *
 * The bar used to scroll sideways with nothing to show that it did, so in a
 * narrow window Undo or Bold could be off the edge. Buttons that do not fit
 * now move into More, the least used first; what is left always shows whole.
 */

const BUTTON = 34;

/** What the whole bar takes, with every button showing. */
export const FULL_WIDTH = 895;

/** As wide as the bar gets however much room there is. The writing tools show;
 *  what is used now and then (diagram, highlight, code…) waits in More. */
export const COMFORTABLE_WIDTH = 525;

/** First to leave the bar, first in this list. Undo, style, bold and to-do stay. */
const LEAVES_FIRST: readonly { id: string; width: number }[] = [
  { id: "clear", width: BUTTON },
  { id: "divider", width: BUTTON },
  { id: "code", width: BUTTON },
  { id: "strike", width: BUTTON },
  { id: "inline-code", width: BUTTON },
  { id: "outdent", width: BUTTON },
  { id: "indent", width: BUTTON },
  { id: "highlight", width: BUTTON },
  { id: "diagram", width: 98 },
  { id: "table", width: BUTTON },
  { id: "underline", width: BUTTON },
  { id: "ordered", width: BUTTON },
  { id: "redo", width: BUTTON },
  { id: "image", width: BUTTON },
  { id: "link", width: BUTTON },
];

/** The buttons to move into More at a width. Zero means not measured yet. */
export function hiddenTools(width: number): ReadonlySet<string> {
  const hidden = new Set<string>();
  if (width <= 0) return hidden;
  let need = FULL_WIDTH;
  for (const tool of LEAVES_FIRST) {
    if (need <= width) break;
    hidden.add(tool.id);
    need -= tool.width;
  }
  return hidden;
}
