/**
 * The date in "by Friday", "due 28 Dec" or "📅 2026-12-31".
 *
 * People write dates the way they say them, and a to-do whose date was not
 * understood used to be listed as if it had none — which reads as "no hurry".
 * What can be worked out is; what cannot, because "Friday" needs to know when
 * it was written, comes back as the words themselves so the list can say so.
 */

export interface Due {
  /** `YYYY-MM-DD`, or null when only the words are known. */
  date: string | null;
  /** The words, when no date could be made of them. */
  words: string | null;
}

export interface DueContext {
  /** `YYYY-MM-DD` the note was written, for "Friday" and "tomorrow". */
  written?: string | null;
  now?: Date;
  /** Whether 3/4 is the 3rd of April. The device's own habit unless given. */
  dayFirst?: boolean;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const DAYS = "sun mon tue wed thu fri sat".split(" ");
const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DAY =
  "(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?)";
const CUE =
  "(?:📅|\\bdue(?:\\s+(?:on|by))?:?|\\bdeadline:?|\\bby|\\bbefore|\\bbis(?:\\s+zum)?|\\bavant(?:\\s+le)?|\\bantes\\s+del?|\\bentro(?:\\s+il)?|期限[:：]?|締切[:：]?|截止[:：]?)\\s*";

const at = (pattern: string) => new RegExp(`${CUE}${pattern}(?![\\p{L}\\p{N}])`, "iu");
const ISO = at("(\\d{4})-(\\d{1,2})-(\\d{1,2})");
const CJK = new RegExp(`${CUE}(?:(\\d{4})年)?(\\d{1,2})月(\\d{1,2})日`, "iu");
const DOTTED = at("(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4}|\\d{2})?");
const SLASHED = at("(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?");
const MONTH_FIRST = at(`${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`);
const DAY_FIRST = at(
  `(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?:,?\\s+(\\d{4}))?`,
);
const SPOKEN = at(`((?:this\\s+|next\\s+)?${DAY}|today|tonight|tomorrow)`);

const pad = (value: number) => String(value).padStart(2, "0");
const stamp = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** A real day, or null: there is no 31 February. */
function day(year: number, month: number, date: number): Date | null {
  const made = new Date(year, month - 1, date);
  return made.getMonth() === month - 1 && made.getDate() === date ? made : null;
}

let habit: boolean | null = null;
function deviceDayFirst(): boolean {
  habit ??= (() => {
    try {
      const parts = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "numeric" })
        .formatToParts(new Date(2026, 11, 28))
        .map((part) => part.type);
      return parts.indexOf("day") < parts.indexOf("month");
    } catch {
      return false;
    }
  })();
  return habit;
}

const parse = (iso: string) => {
  const [year, month, date] = iso.split("-").map(Number) as [number, number, number];
  return new Date(year, month - 1, date);
};

/** With no year: the first one after the note was written, else the nearest to today. */
function withoutYear(month: number, date: number, context: DueContext): Date | null {
  if (context.written) {
    const from = parse(context.written);
    const same = day(from.getFullYear(), month, date);
    return same && same >= from ? same : day(from.getFullYear() + 1, month, date);
  }
  const now = context.now ?? new Date();
  const around = [-1, 0, 1]
    .map((shift) => day(now.getFullYear() + shift, month, date))
    .filter((one): one is Date => one !== null);
  const distance = (one: Date) => Math.abs(one.getTime() - now.getTime());
  return around.sort((a, b) => distance(a) - distance(b))[0] ?? null;
}

export function readDue(text: string, context: DueContext = {}): Due | null {
  const found = (date: Date | null): Due | null =>
    date ? { date: stamp(date), words: null } : null;
  const dated = (year: string | undefined, month: number, date: number) =>
    found(
      year
        ? day(Number(year.length === 2 ? `20${year}` : year), month, date)
        : withoutYear(month, date, context),
    );

  const iso = ISO.exec(text) ?? CJK.exec(text);
  if (iso) return dated(iso[1], Number(iso[2]), Number(iso[3]));
  const dotted = DOTTED.exec(text);
  if (dotted) return dated(dotted[3], Number(dotted[2]), Number(dotted[1]));
  const slashed = SLASHED.exec(text);
  if (slashed) {
    const [a, b] = [Number(slashed[1]), Number(slashed[2])];
    // Only one of the two can be a month when the other is over twelve.
    const dayFirst = a > 12 || (b <= 12 && (context.dayFirst ?? deviceDayFirst()));
    return dated(slashed[3], dayFirst ? b : a, dayFirst ? a : b);
  }
  const monthOf = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  const monthFirst = MONTH_FIRST.exec(text);
  if (monthFirst) return dated(monthFirst[3], monthOf(monthFirst[1]!), Number(monthFirst[2]));
  const dayFirst = DAY_FIRST.exec(text);
  if (dayFirst) return dated(dayFirst[3], monthOf(dayFirst[2]!), Number(dayFirst[1]));

  const spoken = SPOKEN.exec(text);
  if (!spoken) return null;
  const words = spoken[1]!;
  if (!context.written) return { date: null, words };
  const date = parse(context.written);
  if (/^tomorrow$/i.test(words)) date.setDate(date.getDate() + 1);
  else if (spoken[2]) {
    const wanted = DAYS.indexOf(spoken[2].slice(0, 3).toLowerCase());
    const ahead = (wanted - date.getDay() + 7) % 7;
    // "Next Friday" said on a Friday, or any day this week, is in the week after.
    date.setDate(date.getDate() + (/^next/i.test(words) ? ahead || 7 : ahead));
  }
  return found(date);
}

/** The day a note was written: its filename's date, else its `created` property. */
export function writtenOn(path: string, created?: unknown): string | null {
  const named = /(?:^|\/)(\d{4}-\d{2}-\d{2})(?=[^/]*$)/.exec(path)?.[1];
  if (named) return named;
  if (created instanceof Date) return created.toISOString().slice(0, 10);
  return typeof created === "string" ? (/^\d{4}-\d{2}-\d{2}/.exec(created)?.[0] ?? null) : null;
}

const PATTERNS = [ISO, CJK, DOTTED, SLASHED, MONTH_FIRST, DAY_FIRST, SPOKEN];

/** A to-do's words with a new date in place of the one it had, or at the end. */
export function withDue(text: string, date: string): string {
  const marked = `📅 ${date}`;
  const old = PATTERNS.map((pattern) => pattern.exec(text)).find((match) => match !== null);
  if (!old) return `${text.trimEnd()} ${marked}`;
  return text.slice(0, old.index) + marked + text.slice(old.index + old[0].length);
}
