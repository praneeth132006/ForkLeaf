/**
 * The geometry of the home page's branches, as plain numbers.
 *
 * One main line runs down the left of the whole page. The product tour in the
 * hero is a branch round the app window, and the four jobs are four branches
 * that leave together, run down the right-hand side, and come back across the
 * page one at a time: each through its own six commits, then into main.
 *
 * The order is what keeps lines from crossing. The branch that comes back first
 * runs nearest the page, so nothing is ever between it and main.
 *
 * Where there is no room for a right-hand side, each job leaves main just above
 * its own list and rejoins just below it.
 */

export type Point = readonly [x: number, y: number];
export type Tone = "a" | "b" | "c" | "d" | "e";

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Layout {
  width: number;
  /** The column the page's text sits in. */
  left: number;
  right: number;
  /** Enough room each side for branches to run beside the page. */
  wide: boolean;
  /** The line under the hero's buttons, and the app window below it. */
  heroRow: number;
  frame: Box;
  slide: { branch: string; commits: readonly string[]; tone: Tone };
  /** Where the four jobs leave main. */
  jobsRow: number;
  jobs: readonly { branch: string; tone: Tone; items: readonly Box[] }[];
  /** Where main ends. */
  end: Point;
}

export interface Line {
  points: Point[];
  tone: Tone;
  /** One for every corner, or one each, in order. */
  radius: number | readonly number[];
  live?: boolean;
}

export interface Stop {
  at: Point;
  tone: Tone;
  /** A commit is small, a fork or a merge larger, the end of main largest. */
  kind: "commit" | "joint" | "end";
  live?: boolean;
  /** Its place in the sequence, for commits that arrive one by one. */
  order?: number;
}

export interface Label {
  at: Point;
  text: string;
  tone: Tone;
  kind: "branch" | "commit";
  /** Which part of the label sits on the point. */
  anchor: "start" | "middle";
  live?: boolean;
  order?: number;
}

export interface Drawing {
  lines: Line[];
  stops: Stop[];
  labels: Label[];
  /** The one joint that four branches share: a station, top to bottom. */
  station: { x: number; top: number; bottom: number } | null;
}

/** Between neighbouring branches. */
export const PITCH = 16;
/** From a line to the text it runs above. */
const CLEAR = 34;
/** From a commit's centre to the left edge of its label. */
const DOT = 9;

export function branchMap(layout: Layout): Drawing {
  const { left, right, wide, frame, slide, jobs, end } = layout;
  const main = wide ? left - 56 : left - 29;
  const lane = right + 40;
  const step = wide ? 44 : 22;
  const radius = wide ? 26 : 14;

  const lines: Line[] = [
    { points: [[main, 0], [main, end[1]], end], tone: "a", radius: wide ? 44 : 24 },
  ];
  const stops: Stop[] = [{ at: end, tone: "a", kind: "end" }];
  const labels: Label[] = [];
  const joint = (y: number) => stops.push({ at: [main, y], tone: "a", kind: "joint" });

  // The hero: round the window and back.
  const top = layout.heroRow;
  const bottom = frame.bottom + (wide ? 46 : 28);
  const side = wide ? lane : (right + layout.width) / 2;
  const live = { tone: slide.tone, live: true } as const;
  lines.push({
    points: [
      [main, top - step],
      [main + step, top],
      [side, top],
      [side, bottom],
      [main + step, bottom],
      [main, bottom + step],
    ],
    radius,
    ...live,
  });
  joint(top - step);
  joint(bottom + step);

  if (wide) {
    labels.push({
      at: [left + 16, top],
      text: slide.branch,
      kind: "branch",
      anchor: "start",
      ...live,
    });
    slide.commits.forEach((text, order) => {
      const x = left + (right - left) * (0.27 + order * 0.25);
      stops.push({ at: [x, top], kind: "commit", order, ...live });
      labels.push({
        at: [x - DOT, top + 27],
        text,
        kind: "commit",
        anchor: "start",
        order,
        ...live,
      });
    });
  } else {
    const middle = (left + right) / 2;
    labels.push({
      at: [middle, top],
      text: slide.branch,
      kind: "branch",
      anchor: "middle",
      ...live,
    });
  }

  if (!wide) {
    for (const { branch, tone, items } of jobs) {
      const x = left + DOT;
      const run = x - main;
      const first = items[0]!.top + 11;
      const last = items[items.length - 1]!.top + 11;
      const out = first - 40 - run;
      const back = last + 40 + run;
      lines.push({
        points: [
          [main, out],
          [x, out + run],
          [x, back - run],
          [main, back],
        ],
        tone,
        radius,
      });
      joint(out);
      joint(back);
      for (const item of items) {
        stops.push({ at: [x, item.top + 11], tone, kind: "commit" });
      }
      labels.push({ at: [x + 23, out + 8], text: branch, tone, kind: "branch", anchor: "start" });
    }
    return { lines, stops, labels, station: null };
  }

  // The last branch home is the outermost, so it leaves main highest.
  const spread = ((jobs.length - 1) * PITCH) / 2;
  const station = { x: main, top: layout.jobsRow - spread, bottom: layout.jobsRow + spread };

  jobs.forEach(({ branch, tone, items }, n) => {
    const x = lane + n * PITCH;
    const from = station.bottom - n * PITCH;
    const row = Math.min(...items.map((item) => item.top)) - CLEAR;
    const last = items[items.length - 1]!;
    lines.push({
      points: [
        [main, from],
        [x, from],
        [x, row],
        [main + step, row],
        [main, row + step],
      ],
      tone,
      // Neighbours share a centre in the first bend, so the gap between them holds.
      radius: [radius + n * PITCH, radius, radius],
    });
    joint(row + step);
    for (const item of items) {
      stops.push({ at: [item.left + DOT, row], tone, kind: "commit" });
    }
    // Midway along the clear run between the last commit and the bend.
    labels.push({
      at: [(last.left + 2 * DOT + x - radius) / 2, row],
      text: branch,
      tone,
      kind: "branch",
      anchor: "middle",
    });
  });

  return { lines, stops, labels, station };
}

const round = (value: number) => Math.round(value * 10) / 10;

/** Straight runs joined by true arcs, so parallel lines stay parallel in a bend. */
export function route(points: readonly Point[], radius: Line["radius"]): string {
  let d = `M${round(points[0]![0])} ${round(points[0]![1])}`;

  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!;
    const [px, py] = points[i - 1]!;
    const [nx, ny] = points[i + 1]!;
    const before = Math.hypot(x - px, y - py);
    const after = Math.hypot(nx - x, ny - y);
    const [ax, ay] = [(x - px) / before, (y - py) / before];
    const [bx, by] = [(nx - x) / after, (ny - y) / after];
    const turn = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by)));
    const half = Math.tan(turn / 2);
    if (half < 0.001) continue;

    const wanted = typeof radius === "number" ? radius : radius[i - 1]!;
    const trim = Math.min(wanted * half, before / 2, after / 2);
    const r = round(trim / half);
    const clockwise = ax * by - ay * bx > 0 ? 1 : 0;
    d += `L${round(x - ax * trim)} ${round(y - ay * trim)}`;
    d += `A${r} ${r} 0 0 ${clockwise} ${round(x + bx * trim)} ${round(y + by * trim)}`;
  }

  const [x, y] = points[points.length - 1]!;
  return `${d}L${round(x)} ${round(y)}`;
}
