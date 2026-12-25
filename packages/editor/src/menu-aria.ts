import { useEffect } from "react";
import type { Editor } from "@tiptap/core";

/**
 * Ties a menu drawn beside the caret to the text the caret is in.
 *
 * Focus stays in the note while such a menu is open, so a screen reader hears
 * nothing about it unless the note itself names the list and the row that is
 * highlighted. The attributes come off again when the menu closes.
 */
export function useMenuAria(editor: Editor, listId: string, activeId: string | null): void {
  useEffect(() => {
    if (!activeId || editor.isDestroyed) return;
    const { dom } = editor.view;
    dom.setAttribute("aria-haspopup", "listbox");
    dom.setAttribute("aria-controls", listId);
    dom.setAttribute("aria-activedescendant", activeId);
    return () => {
      for (const name of ["aria-haspopup", "aria-controls", "aria-activedescendant"]) {
        dom.removeAttribute(name);
      }
    };
  }, [editor, listId, activeId]);
}
