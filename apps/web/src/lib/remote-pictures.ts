import { needsLoading } from "./assets";

/**
 * Pictures that live on somebody else's site.
 *
 * Showing one tells that site when a note was opened, from which address, and
 * a picture one pixel wide exists for nothing else. So they wait to be asked
 * for, by site or for good.
 */
const KEY = "forkleaf:remote-pictures";
const CHANGED = "forkleaf:remote-pictures-changed";

export interface RemotePictureChoice {
  always: boolean;
  hosts: readonly string[];
}

export function readRemoteChoice(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseRemoteChoice(raw: string): RemotePictureChoice {
  try {
    const value = JSON.parse(raw) as Partial<RemotePictureChoice>;
    return {
      always: value.always === true,
      hosts: Array.isArray(value.hosts) ? value.hosts.filter((h) => typeof h === "string") : [],
    };
  } catch {
    return { always: false, hosts: [] };
  }
}

export function writeRemoteChoice(choice: RemotePictureChoice): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Not remembered, so it asks again.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onRemoteChoice(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** The site a picture would be asked for from, or null when it is not remote. */
export function remoteHost(src: string): string | null {
  if (!/^(https?:)?\/\//i.test(src)) return null;
  try {
    const url = new URL(src, "https://x.invalid");
    return typeof window !== "undefined" && url.host === window.location.host ? null : url.host;
  } catch {
    return null;
  }
}

export function mayLoad(src: string, choice: RemotePictureChoice): boolean {
  const host = remoteHost(src);
  return host === null || choice.always || choice.hosts.includes(host);
}

const CODE = /(^|\n)(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\2[^\n]*(?=\n|$)|$)|`[^`\n]*`/g;
const PICTURE =
  /(!\[(?:\\.|[^\]\\])*\]\(\s*<?)((?:https?:)?\/\/[^\s)>]+)|(<img\b[^>]*?\bsrc\s*=\s*["'])((?:https?:)?\/\/[^"']+)/gi;

/** Rewrites the address of every remote picture outside code. */
export function mapRemotePictures(markdown: string, change: (src: string) => string): string {
  let out = "";
  let at = 0;
  const outside = (text: string) =>
    text.replace(PICTURE, (_all, open?: string, src?: string, tag?: string, tagSrc?: string) =>
      open !== undefined ? open + change(src!) : tag! + change(tagSrc!),
    );
  for (const match of markdown.matchAll(CODE)) {
    out += outside(markdown.slice(at, match.index)) + match[0];
    at = match.index + match[0].length;
  }
  return out + outside(markdown.slice(at));
}

export function remotePictures(markdown: string): string[] {
  const found = new Set<string>();
  mapRemotePictures(markdown, (src) => {
    if (remoteHost(src)) found.add(src);
    return src;
  });
  return [...found];
}

/** Drawn in place of a picture that has not been asked for. */
export function waitingPicture(src: string): string {
  return needsLoading(remoteHost(src) ?? "another site");
}
