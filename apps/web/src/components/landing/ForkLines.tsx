import React from "react";

/**
 * The fork lines on the home page: the name, drawn like a metro map.
 *
 * The heavy line is a repository's history and the open circles are commits.
 * Where a coloured line leaves it, somebody forked; where one comes back, their
 * work was merged. The page opens with the forks leaving and closes with them
 * rejoining.
 *
 * Everything is in pixels measured from the middle of the drawing and from the
 * main line, so a narrower window crops the ends rather than squeezing the
 * bends. Drawn on the server: no image to load, and the colours are tokens.
 */

type Point = readonly [x: number, y: number];
type Tone = "a" | "b" | "c";

interface Line {
  tone: Tone;
  points: readonly Point[];
  /** Seconds before it starts to draw. */
  delay: number;
}

interface Stop {
  tone: Tone;
  at: Point;
  delay: number;
}

interface Drawing {
  weight: number;
  bend: number;
  /** How far the highest line sits above the main one. */
  rise: number;
  lines: readonly Line[];
  stops: readonly Stop[];
}

/** Past both edges of any screen. */
const FAR = 2400;

/** Leaves the main line at `x`, climbs at 45 degrees and carries on. */
const leaving = (x: number, rise: number, run: number, end = FAR): Point[] => [
  [x, 0],
  [x + run, 0],
  [x + run + rise, -rise],
  [end, -rise],
];

/** Leaves the main line at `x` and is back on it by `end`. */
const returning = (x: number, rise: number, run: number, end: number): Point[] => [
  [x, 0],
  [x + run, 0],
  [x + run + rise, -rise],
  [end - run - rise, -rise],
  [end - run, 0],
  [end, 0],
];

const MAIN: Line = {
  tone: "a",
  points: [
    [-FAR, 0],
    [FAR, 0],
  ],
  delay: 0,
};

const DRAWINGS = {
  /** The hero's: two people take the work their own way. */
  fork: {
    weight: 14,
    bend: 30,
    rise: 190,
    lines: [
      MAIN,
      { tone: "b", points: leaving(250, 190, 70), delay: 0.55 },
      { tone: "c", points: leaving(410, 95, 70), delay: 0.75 },
    ],
    stops: [
      { tone: "a", at: [-420, 0], delay: 0.35 },
      { tone: "a", at: [250, 0], delay: 0.55 },
      { tone: "a", at: [410, 0], delay: 0.7 },
      { tone: "b", at: [636, -190], delay: 1.15 },
      { tone: "c", at: [636, -95], delay: 1.25 },
    ],
  },
  /** A fork that goes its own way. */
  own: {
    weight: 10,
    bend: 22,
    rise: 76,
    lines: [MAIN, { tone: "b", points: leaving(-70, 76, 46), delay: 0.4 }],
    stops: [
      { tone: "a", at: [-210, 0], delay: 0.3 },
      { tone: "a", at: [-70, 0], delay: 0.4 },
      { tone: "b", at: [190, -76], delay: 0.9 },
    ],
  },
  /** Out and back: a branch, then a merge. */
  merge: {
    weight: 10,
    bend: 22,
    rise: 76,
    lines: [MAIN, { tone: "c", points: returning(-220, 76, 42, 220), delay: 0.4 }],
    stops: [
      { tone: "a", at: [-220, 0], delay: 0.35 },
      { tone: "c", at: [0, -76], delay: 0.8 },
      { tone: "a", at: [220, 0], delay: 1.1 },
    ],
  },
  /** Out and back twice, a little further each time. */
  repeat: {
    weight: 10,
    bend: 18,
    rise: 88,
    lines: [
      MAIN,
      { tone: "b", points: returning(-260, 44, 34, -40), delay: 0.35 },
      { tone: "c", points: returning(-40, 88, 34, 270), delay: 0.7 },
    ],
    stops: [
      { tone: "a", at: [-260, 0], delay: 0.35 },
      { tone: "a", at: [-40, 0], delay: 0.7 },
      { tone: "a", at: [270, 0], delay: 1.2 },
    ],
  },
  /** One line becoming three. */
  spread: {
    weight: 10,
    bend: 18,
    rise: 88,
    lines: [
      MAIN,
      { tone: "b", points: leaving(-170, 88, 40), delay: 0.4 },
      { tone: "c", points: leaving(-60, 44, 40), delay: 0.55 },
    ],
    stops: [
      { tone: "a", at: [-170, 0], delay: 0.4 },
      { tone: "a", at: [-60, 0], delay: 0.55 },
      { tone: "b", at: [200, -88], delay: 0.95 },
      { tone: "c", at: [200, -44], delay: 1.05 },
    ],
  },
} satisfies Record<string, Drawing>;

export type ForkLinesName = keyof typeof DRAWINGS;

/** The slowest delay above, for turning seconds into scroll progress. */
const LONGEST = 1.25;

const starts = (delay: number) =>
  ({
    animationDelay: `${delay}s`,
    "--at": Math.min(1, delay / LONGEST).toFixed(2),
  }) as React.CSSProperties;

const round = (value: number) => Math.round(value * 10) / 10;

/** Straight runs joined by rounded corners. */
function route(points: readonly Point[], bend: number): string {
  let d = `M${points[0]![0]} ${points[0]![1]}`;

  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]!;
    const toward = ([px, py]: Point) => {
      const length = Math.hypot(px - x, py - y);
      const step = Math.min(bend, length / 2) / length;
      return `${round(x + (px - x) * step)} ${round(y + (py - y) * step)}`;
    };
    d += `L${toward(points[i - 1]!)}Q${x} ${y} ${toward(points[i + 1]!)}`;
  }

  const [x, y] = points[points.length - 1]!;
  return `${d}L${x} ${y}`;
}

/**
 * Sits on its parent's bottom edge: the main line runs along it and the forks
 * rise above. The parent must be positioned, and something further up must clip.
 */
export function ForkLines({
  name,
  mirror = false,
  className = "",
}: {
  name: ForkLinesName;
  /** Turned round, so the forks come in from the left and join. */
  mirror?: boolean;
  className?: string;
}) {
  const { weight, bend, rise, lines, stops }: Drawing = DRAWINGS[name];
  const height = rise + weight * 4;

  return (
    <svg
      viewBox={`-1200 ${-rise - weight * 2} 2400 ${height}`}
      width={2400}
      height={height}
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute bottom-0 left-1/2 max-w-none origin-bottom -translate-x-1/2 overflow-visible ${className}`}
    >
      <g transform={mirror ? "scale(-1 1)" : undefined} strokeWidth={weight}>
        {lines.map((line, index) => (
          <path
            key={index}
            d={route(line.points, bend)}
            pathLength={1}
            className="fl-line"
            data-tone={line.tone}
            style={starts(line.delay)}
          />
        ))}
        {stops.map((stop) => (
          <circle
            key={stop.at.join()}
            cx={stop.at[0]}
            cy={stop.at[1]}
            r={weight * 1.08}
            strokeWidth={weight * 0.55}
            className="fl-stop"
            data-tone={stop.tone}
            style={starts(stop.delay)}
          />
        ))}
      </g>
    </svg>
  );
}
