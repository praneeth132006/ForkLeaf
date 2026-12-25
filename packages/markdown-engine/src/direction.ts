/** Scripts written from right to left. */
const RTL =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;

/**
 * Which way a paragraph runs: the way its first letter does.
 *
 * The rule browsers use for `dir="auto"`, worked out here because that
 * attribute looks no further than the nearest list or quote, and because a
 * Word file has to be told.
 */
export function textDirection(text: string): "rtl" | "ltr" | null {
  const first = /\p{L}/u.exec(text)?.[0];
  if (!first) return null;
  return RTL.test(first) ? "rtl" : "ltr";
}
