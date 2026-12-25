import { describe, expect, it } from "vitest";
import { branchMap, route, type Box, type Layout, type Line, type Point } from "./branch-map";

const TONES = ["b", "c", "d", "e"] as const;

function layout(wide: boolean): Layout {
  const [left, right, width] = wide ? [168, 1272, 1440] : [44, 366, 390];
  const items = (top: number): Box[] =>
    Array.from({ length: 6 }, (_, i) =>
      wide
        ? { left: left + i * 184, right: left + i * 184 + 160, top, bottom: top + 80 }
        : { left: left + 32, right, top: top + i * 70, bottom: top + i * 70 + 50 },
    );
  return {
    width,
    left,
    right,
    wide,
    heroRow: 520,
    frame: { left, right, top: 700, bottom: 1200 },
    slide: { branch: "write", commits: ["one", "two", "three"], tone: "b" },
    jobsRow: 1500,
    jobs: TONES.map((tone, n) => ({ branch: `job-${n}`, tone, items: items(2600 + n * 1100) })),
    end: [width / 2, 9000],
  };
}

const segments = ({ points }: Line) => points.slice(1).map((to, i) => [points[i]!, to] as const);

/** Whether two segments cross somewhere other than at an end. */
function cross([a, b]: readonly [Point, Point], [c, d]: readonly [Point, Point]): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

describe.each([
  ["wide", true],
  ["narrow", false],
])("branchMap, %s", (_, wide) => {
  const map = branchMap(layout(wide));
  const main = map.lines[0]!.points[0]![0];
  const branches = map.lines.slice(1);

  it("never crosses one line with another", () => {
    for (const [i, line] of map.lines.entries()) {
      for (const other of map.lines.slice(i + 1)) {
        for (const a of segments(line)) {
          for (const b of segments(other)) expect(cross(a, b)).toBe(false);
        }
      }
    }
  });

  it("starts and ends every branch on a joint of main", () => {
    const joints = map.stops.filter((stop) => stop.kind === "joint").map((stop) => stop.at[1]);
    const { station } = map;
    for (const { points } of branches) {
      for (const [x, y] of [points[0]!, points[points.length - 1]!]) {
        expect(x).toBe(main);
        const shared = station !== null && y >= station.top && y <= station.bottom;
        expect(shared || joints.includes(y)).toBe(true);
      }
    }
  });

  it("puts every commit and branch name on a straight part of its own line", () => {
    const marks = [
      ...map.stops.filter((stop) => stop.kind === "commit"),
      ...map.labels.filter((label) => label.kind === "branch" && wide),
    ];
    for (const { at, tone } of marks) {
      const on = branches.filter((line) => line.tone === tone).flatMap(segments);
      const hit = on.some(([a, b]) =>
        a[1] === b[1]
          ? at[1] === a[1] && at[0] > Math.min(a[0], b[0]) && at[0] < Math.max(a[0], b[0])
          : a[0] === b[0] &&
            at[0] === a[0] &&
            at[1] > Math.min(a[1], b[1]) &&
            at[1] < Math.max(a[1], b[1]),
      );
      expect(hit).toBe(true);
    }
  });
});

describe("route", () => {
  it("rounds a corner with an arc that starts and ends one radius from it", () => {
    const corner: Point[] = [
      [0, 0],
      [100, 0],
      [100, 100],
    ];
    expect(route(corner, 20)).toBe("M0 0L80 0A20 20 0 0 1 100 20L100 100");
  });

  it("never rounds past the middle of a short run", () => {
    const short: Point[] = [
      [0, 0],
      [10, 0],
      [10, 100],
    ];
    expect(route(short, 20)).toBe("M0 0L5 0A5 5 0 0 1 10 5L10 100");
  });
});
