import { imageSize } from "@forkleaf/markdown-engine";

/**
 * The field under a selected picture, for saying what it shows.
 *
 * Someone who cannot see the picture hears this instead, and it is what stands
 * in for a picture that does not load. It sits beside the editor's own content
 * rather than in it, so it can never end up in the note.
 */
export function describePicture(
  picture: HTMLImageElement,
  alt: string,
  save: (alt: string) => void,
  leave: () => void,
): () => void {
  const home = picture.closest(".ProseMirror")?.parentElement;
  if (!home) return () => undefined;

  // `A cat|300` carries a width after the words, which is kept.
  const words = imageSize(alt).alt;
  const size = alt.startsWith(words) ? alt.slice(words.length) : "";

  const field = document.createElement("input");
  field.type = "text";
  field.value = words;
  field.placeholder = "Describe this picture for someone who cannot see it";
  field.setAttribute("aria-label", "Picture description");
  field.className = "fl-picture-description";

  const place = () => {
    const outer = home.getBoundingClientRect();
    const inner = picture.getBoundingClientRect();
    field.style.top = `${inner.bottom - outer.top + home.scrollTop + 6}px`;
    field.style.left = `${inner.left - outer.left}px`;
  };

  let saved = words;
  const commit = () => {
    const next = field.value.trim();
    if (next === saved) return;
    saved = next;
    save(next + size);
  };

  field.addEventListener("mousedown", (event) => event.stopPropagation());
  field.addEventListener("change", commit);
  field.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") field.value = saved;
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    commit();
    leave();
  });

  if (getComputedStyle(home).position === "static") home.style.position = "relative";
  home.append(field);
  place();
  picture.addEventListener("load", place);

  return () => {
    commit();
    picture.removeEventListener("load", place);
    field.remove();
  };
}
