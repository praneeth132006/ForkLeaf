import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useMenuAria } from "./menu-aria";
import type { LinkBridge } from "./links";
import { readLinkQuery, suggestLinks, type LinkQuery, type LinkSuggestion } from "./link-suggest";

export interface MenuPlace {
  left: number;
  top?: number;
  bottom?: number;
}

/** The link or tag being typed at the caret, with `from` as a document position. */
export function linkQueryAt(editor: Editor): LinkQuery | null {
  const { $from, empty } = editor.state.selection;
  if (!empty || !editor.isEditable || $from.parent.type.spec.code) return null;
  if ($from.marks().some((mark) => mark.type.spec.code)) return null;
  // One character per leaf, so offsets in the text are offsets in the document.
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\n");
  const query = readLinkQuery(before);
  return query && { ...query, from: $from.start() + query.from };
}

/** Puts a suggestion where the typing was, closing the link if it is one. */
export function applyLinkSuggestion(editor: Editor, query: LinkQuery, item: LinkSuggestion): void {
  const { $from, from: caret } = editor.state.selection;
  const after = $from.parent.textBetween($from.parentOffset, $from.parent.content.size, "", "\n");
  const link = query.kind !== "tag";
  const closing = link ? (after.startsWith("]]") ? 2 : after.startsWith("]") ? 1 : 0) : 0;
  const text = link ? `${item.insert}]]` : `${item.insert} `;
  editor.view.dispatch(
    editor.state.tr.insertText(text, query.from, caret + closing).scrollIntoView(),
  );
  editor.commands.focus();
}

export function LinkMenu({
  editor,
  links,
  placeMenu,
}: {
  editor: Editor;
  links: LinkBridge | undefined;
  placeMenu: (caret: { left: number; top: number; bottom: number }) => MenuPlace;
}) {
  const [query, setQuery] = useState<LinkQuery | null>(null);
  const [place, setPlace] = useState<MenuPlace>({ left: 0, top: 0 });
  const [selected, setSelected] = useState(0);
  /** Where Escape was pressed: the menu stays away until another link starts. */
  const dismissed = useRef<number | null>(null);

  useEffect(() => {
    let last = "";
    const update = () => {
      const next = linkQueryAt(editor);
      if (next?.from !== dismissed.current) dismissed.current = null;
      const shown = next && dismissed.current === null ? next : null;
      const key = shown ? `${shown.kind}:${shown.from}:${shown.query}` : "";
      if (key !== last) {
        last = key;
        setQuery(shown);
        setSelected(0);
      }
      if (!shown) return;
      try {
        setPlace(placeMenu(editor.view.coordsAtPos(shown.from)));
      } catch {
        // The position can be out of range in the middle of a large edit.
      }
    };
    const close = () => {
      last = "";
      setQuery(null);
    };
    // Only typing opens it: clicking into a finished link is not writing one.
    const typed = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (transaction.docChanged || last) update();
    };
    editor.on("transaction", typed);
    editor.on("blur", close);
    window.addEventListener("scroll", update, true);
    return () => {
      editor.off("transaction", typed);
      editor.off("blur", close);
      window.removeEventListener("scroll", update, true);
    };
  }, [editor, placeMenu]);

  const items = useMemo(() => (query ? suggestLinks(query, links) : []), [query, links]);
  const live = useRef({ items, selected, query });
  live.current = { items, selected, query };
  const open = items.length > 0;

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const { items: list, selected: index, query: at } = live.current;
      if (!at || list.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (step) setSelected((index + step + list.length) % list.length);
      else if (event.key === "Enter" || event.key === "Tab") {
        applyLinkSuggestion(editor, at, list[index]!);
      } else if (event.key === "Escape") {
        dismissed.current = at.from;
        setQuery(null);
      } else return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [open, editor]);

  useMenuAria(editor, "fl-link-menu", open && query ? `fl-link-${selected}` : null);

  if (!open || !query) return null;
  const title = { note: "Link to a note", heading: "Link to a heading", tag: "Tags" }[query.kind];

  return (
    <div
      id="fl-link-menu"
      role="listbox"
      aria-label={title}
      className="fixed z-50 max-h-[320px] w-80 overflow-y-auto rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-1 shadow-[var(--fl-shadow-lg)]"
      style={place}
    >
      {items.map((item, index) => (
        <button
          key={`${item.label}:${item.detail}:${index}`}
          id={`fl-link-${index}`}
          type="button"
          role="option"
          aria-selected={index === selected}
          ref={(element) => {
            if (index === selected) element?.scrollIntoView?.({ block: "nearest" });
          }}
          onMouseDown={(event) => event.preventDefault()}
          onMouseEnter={() => setSelected(index)}
          onClick={() => applyLinkSuggestion(editor, query, item)}
          className={`block w-full rounded-lg px-2.5 py-1.5 text-left ${
            index === selected ? "bg-[var(--fl-elevated)]" : ""
          }`}
        >
          <span className="block truncate text-[13px] font-medium text-[var(--fl-text)]">
            {item.label}
          </span>
          {item.detail && (
            <span className="block truncate text-[11.5px] text-[var(--fl-muted)]">
              {item.detail}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
