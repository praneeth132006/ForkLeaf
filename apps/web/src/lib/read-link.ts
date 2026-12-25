/**
 * A note inside a link, for somebody with no account anywhere.
 *
 * The whole note is packed into the part of the address after `#`, which a
 * browser never sends to a server. So nothing is uploaded and nothing has to be
 * kept: the link is the note, as it was when the link was made.
 */
export interface SharedNote {
  title: string;
  markdown: string;
}

/** The longest link offered. Browsers open longer ones; almost nothing sends them. */
export const LONGEST_LINK = 30_000;
/** Beyond this some chat and mail programs cut a link short. */
export const LONG_LINK = 2_000;
/** What a link may unpack to, so that a small one cannot fill the memory. */
const MOST_BYTES = 2_000_000;

const PREFIX = "#n=";

async function through(bytes: Uint8Array, by: GenericTransformStream, most = Infinity) {
  const reader = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(by as ReadableWritablePair<Uint8Array, Uint8Array>)
    .getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) {
      await reader.cancel();
      throw new Error("too large");
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** The link's `#…` part for a note, or null when it would be too long to send. */
export async function packNote(note: SharedNote): Promise<string | null> {
  const bytes = new TextEncoder().encode(JSON.stringify([note.title, note.markdown]));
  const packed = await through(bytes, new CompressionStream("deflate-raw"));
  let text = "";
  for (const byte of packed) text += String.fromCharCode(byte);
  const hash = PREFIX + btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return hash.length > LONGEST_LINK ? null : hash;
}

/** The note in a link, or null when it is not one or was cut short. */
export async function unpackNote(hash: string): Promise<SharedNote | null> {
  if (!hash.startsWith(PREFIX) || hash.length > LONGEST_LINK) return null;
  try {
    const text = atob(hash.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(text, (letter) => letter.charCodeAt(0));
    const plain = await through(bytes, new DecompressionStream("deflate-raw"), MOST_BYTES);
    const read: unknown = JSON.parse(new TextDecoder().decode(plain));
    if (!Array.isArray(read) || typeof read[0] !== "string" || typeof read[1] !== "string") {
      return null;
    }
    return { title: read[0], markdown: read[1] };
  } catch {
    return null;
  }
}
