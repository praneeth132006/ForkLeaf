/** References from a BibTeX file, as every reference manager can export one. */
export interface Reference {
  key: string;
  text: string;
}

/** The DOI in what somebody pasted: bare, as `doi:…`, or as a link. */
export function readDoi(text: string): string | null {
  const found = /^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/\S{1,200})$/i.exec(
    text.trim(),
  );
  return found?.[1]?.replace(/[.,;]+$/, "") ?? null;
}

const ACCENTS: Record<string, string> = {
  "`": "\u0300",
  "'": "\u0301",
  "^": "\u0302",
  "~": "\u0303",
  '"': "\u0308",
  "=": "\u0304",
  c: "\u0327",
  v: "\u030C",
  H: "\u030B",
};

/** TeX's ways of writing letters, dashes and capitals, as plain text. */
function plain(value: string): string {
  return value
    .replace(/\\([`'^~"=])\s*\{?\\?([A-Za-z])\}?/g, (_, mark: string, letter: string) =>
      (letter + ACCENTS[mark]!).normalize("NFC"),
    )
    .replace(/\\([cvH])\s*\{([A-Za-z])\}/g, (_, mark: string, letter: string) =>
      (letter + ACCENTS[mark]!).normalize("NFC"),
    )
    .replace(/\\ss\b\s*(\{\})?/g, "ß")
    .replace(/\\o\b\s*(\{\})?/g, "ø")
    .replace(/\\([&%$#_])/g, "$1")
    .replace(/\\[a-zA-Z]+\s*/g, "")
    .replace(/[{}]/g, "")
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/~/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fieldsOf(body: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let at = 0;
  for (;;) {
    const name = /([A-Za-z][\w-]*)\s*=\s*/g;
    name.lastIndex = at;
    const found = name.exec(body);
    if (!found) return fields;
    let end = name.lastIndex;
    const open = body[end];
    if (open === "{" || open === '"') {
      let depth = 0;
      const start = end + 1;
      for (; end < body.length; end++) {
        const letter = body[end];
        if (letter === "\\") end++;
        else if (letter === "{") depth++;
        else if (letter === "}") {
          depth--;
          if (open === "{" && depth === 0) break;
        } else if (letter === '"' && open === '"' && depth === 0 && end >= start) break;
      }
      fields[found[1]!.toLowerCase()] = plain(body.slice(start, end));
    } else {
      const bare = /^[^,\n}]*/.exec(body.slice(end))![0];
      fields[found[1]!.toLowerCase()] = plain(bare);
      end += bare.length;
    }
    at = end + 1;
  }
}

function people(value: string | undefined): string {
  if (!value) return "";
  const names = value.split(/\s+and\s+/i).map((name) => {
    if (/^others$/i.test(name)) return "et al.";
    const [family, given] = name.includes(",")
      ? (name.split(/,\s*/, 2) as [string, string])
      : [name.split(" ").pop()!, name.split(" ").slice(0, -1).join(" ")];
    const initials = given
      .split(/[\s.-]+/)
      .filter(Boolean)
      .map((part) => `${[...part][0]}.`)
      .join(" ");
    return initials ? `${family}, ${initials}` : family;
  });
  if (names.length < 2) return names[0] ?? "";
  if (names.at(-1) === "et al.") return `${names.slice(0, -1).join(", ")} et al.`;
  return `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
}

export function readBibtex(source: string): Reference[] {
  const found: Reference[] = [];
  const starts = [...source.matchAll(/@([A-Za-z]+)\s*\{\s*([^,\s{}]+)\s*,/g)];
  starts.forEach((start, index) => {
    if (/^(comment|string|preamble)$/i.test(start[1]!)) return;
    const from = start.index + start[0].length;
    const f = fieldsOf(source.slice(from, starts[index + 1]?.index ?? source.length));
    const year = f.year || /\d{4}/.exec(f.date ?? "")?.[0] || "n.d.";
    const who = people(f.author || f.editor);
    const place = f.journal || f.journaltitle || f.booktitle;
    const volume = f.volume ? ` ${f.volume}${f.number ? `(${f.number})` : ""}` : "";
    const link = f.doi
      ? `https://doi.org/${f.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")}`
      : f.url;
    const text = [
      who ? `${who} (${year}).` : `(${year}).`,
      f.title && `${place ? f.title : `*${f.title}*`}.`,
      place && `*${place}*${volume}${f.pages ? `, ${f.pages}` : ""}.`,
      !place && f.publisher && `${f.publisher}.`,
      link,
    ]
      .filter(Boolean)
      .join(" ")
      .replace(/([.?!])\./g, "$1");
    found.push({ key: start[2]!, text });
  });
  return found;
}

/**
 * Puts the references a note cites under it, and numbers them.
 *
 * `[@smith2020]` becomes a footnote, which every view and export already
 * numbers and links. With nothing cited yet, they are listed instead, each
 * with the key to cite it by.
 */
export function withReferences(
  content: string,
  references: readonly Reference[],
): { content: string; cited: number; listed: number; missing: string[] } {
  const known = new Map(references.map((reference) => [reference.key.toLowerCase(), reference]));
  const cited = new Map<string, Reference>();
  const missing = new Set<string>();
  // Code is set aside: an address like [@media] there is not a citation. The
  // rich view writes the brackets as \[@key\], which means the same.
  const pieces = content.split(/(^(?:```|~~~)[\s\S]*?^(?:```|~~~)[^\n]*$|`[^`\n]+`)/m);
  const body = pieces
    .map((piece, index) =>
      index % 2 === 1
        ? piece
        : piece.replace(
            /\\?\[(@[^\s\]\\;,]+(?:\s*[;,]\s*@[^\s\]\\;,]+)*)\\?\]/g,
            (whole, inside: string) => {
              const keys = inside.split(/\s*[;,]\s*/).map((key) => key.slice(1));
              const absent = keys.filter((key) => !known.has(key.toLowerCase()));
              absent.forEach((key) => missing.add(key));
              if (absent.length > 0) return whole;
              return keys
                .map((key) => {
                  const reference = known.get(key.toLowerCase())!;
                  cited.set(reference.key, reference);
                  return `[^${reference.key}]`;
                })
                .join("");
            },
          ),
    )
    .join("")
    .trimEnd();

  const fresh = [...cited.values()].filter(({ key }) => !body.includes(`[^${key}]:`));
  if (cited.size > 0) {
    const added = fresh.map(({ key, text }) => `[^${key}]: ${text}`).join("\n\n");
    return {
      content: `${body}${added ? `\n\n${added}` : ""}\n`,
      cited: cited.size,
      listed: 0,
      missing: [...missing],
    };
  }
  if (missing.size > 0 || references.length === 0)
    return { content, cited: 0, listed: 0, missing: [...missing] };
  const list = [...references]
    .sort((a, b) => a.text.localeCompare(b.text))
    .map(({ key, text }) => `- ${text} \`[@${key}]\``);
  return {
    content: `${body}\n\n## References\n\n${list.join("\n")}\n`,
    cited: 0,
    listed: list.length,
    missing: [],
  };
}
