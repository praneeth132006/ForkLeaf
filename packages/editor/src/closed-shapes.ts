/**
 * The parts of an icon's path that close: a page, a box, a circle.
 *
 * They are what an icon's wash of colour goes in. Filling the whole path would
 * also fill the bend of an open arrow.
 */
export function closedShapes(d: string): string {
  return (d.match(/M[^M]*Z/gi) ?? []).join("");
}
