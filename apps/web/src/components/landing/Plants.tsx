import React from "react";

/**
 * The plants on the home page: beside the hero and the closing call to action,
 * and on the blue plates in between.
 *
 * They are the ForkLeaf mark at full size: a git history whose branches end in
 * leaves. They are coloured like a cyanotype, the blue print botanists made of
 * a specimen so that a record would outlast the plant, which is the headline's
 * own claim. Open circles are the commits where a branch forks.
 *
 * Drawn rather than fetched: every shape is worked out here on the server from
 * a few curves, so there is no image to load and the colours follow the theme.
 */

type Point = readonly [number, number];

interface Stem {
  /** A cubic curve, from the root to the tip. */
  curve: readonly [Point, Point, Point, Point];
  /** How many leaves, alternating from side to side. */
  leaves: number;
  /** Length of the largest leaf. */
  size: number;
  /** Where along the stem the first leaf grows, from 0 to 1. */
  from: number;
  /** Seconds before the stem starts to grow. */
  delay: number;
}

interface Species {
  stems: readonly Stem[];
  /** Width of a leaf as a share of its length. */
  width: number;
  /** Degrees between a leaf and its stem, at the root and lost by the tip. */
  spread: readonly [number, number];
}

const BROAD_STEMS: readonly Stem[] = [
  {
    curve: [
      [250, 780],
      [236, 600],
      [96, 470],
      [150, 120],
    ],
    leaves: 9,
    size: 104,
    from: 0.3,
    delay: 0,
  },
  {
    curve: [
      [216, 612],
      [196, 520],
      [330, 500],
      [300, 356],
    ],
    leaves: 5,
    size: 62,
    from: 0.42,
    delay: 0.35,
  },
  {
    curve: [
      [158, 440],
      [130, 380],
      [30, 392],
      [20, 270],
    ],
    leaves: 4,
    size: 58,
    from: 0.45,
    delay: 0.55,
  },
];

const FERN_STEMS: readonly Stem[] = [
  {
    curve: [
      [120, 780],
      [120, 560],
      [300, 420],
      [214, 96],
    ],
    leaves: 30,
    size: 92,
    from: 0.2,
    delay: 0.15,
  },
  {
    curve: [
      [144, 640],
      [130, 560],
      [36, 520],
      [58, 372],
    ],
    leaves: 18,
    size: 48,
    from: 0.28,
    delay: 0.5,
  },
];

const EUCALYPTUS_STEMS: readonly Stem[] = [
  {
    curve: [
      [190, 780],
      [210, 580],
      [90, 380],
      [190, 90],
    ],
    leaves: 17,
    size: 76,
    from: 0.16,
    delay: 0,
  },
  {
    curve: [
      [186, 600],
      [200, 500],
      [320, 470],
      [316, 300],
    ],
    leaves: 9,
    size: 50,
    from: 0.3,
    delay: 0.4,
  },
];

const WILLOW_STEMS: readonly Stem[] = [
  {
    curve: [
      [170, 780],
      [150, 540],
      [270, 330],
      [170, 80],
    ],
    leaves: 19,
    size: 142,
    from: 0.14,
    delay: 0,
  },
  {
    curve: [
      [182, 560],
      [160, 470],
      [60, 440],
      [40, 290],
    ],
    leaves: 10,
    size: 92,
    from: 0.3,
    delay: 0.4,
  },
];

const SPECIES = {
  broad: { stems: BROAD_STEMS, width: 0.46, spread: [52, 14] },
  fern: { stems: FERN_STEMS, width: 0.26, spread: [66, 22] },
  eucalyptus: { stems: EUCALYPTUS_STEMS, width: 0.82, spread: [62, 16] },
  willow: { stems: WILLOW_STEMS, width: 0.17, spread: [40, 12] },
} satisfies Record<string, Species>;

export type PlantName = keyof typeof SPECIES;

const round = (value: number) => Math.round(value * 10) / 10;

function pointAt([a, b, c, d]: Stem["curve"], t: number): { at: Point; angle: number } {
  const u = 1 - t;
  const along = (axis: 0 | 1) =>
    u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis];
  const slope = (axis: 0 | 1) =>
    3 * u * u * (b[axis] - a[axis]) +
    6 * u * t * (c[axis] - b[axis]) +
    3 * t * t * (d[axis] - c[axis]);

  return {
    at: [round(along(0)), round(along(1))],
    angle: (Math.atan2(slope(1), slope(0)) * 180) / Math.PI,
  };
}

/** A leaf lying along the x axis with its stalk at the origin. */
function leafPath(length: number, width: number): string {
  const l = round(length);
  const at = (x: number, y: number) => `${round(length * x)} ${round(width * y)}`;
  return `M0 0C${at(0.2, -0.62)} ${at(0.62, -0.6)} ${l} 0C${at(0.66, 0.44)} ${at(0.24, 0.6)} 0 0Z`;
}

function leavesOf(stem: Stem, { width, spread }: Species) {
  return Array.from({ length: stem.leaves }, (_, index) => {
    const last = index === stem.leaves - 1;
    const share = index / (stem.leaves - 1);
    const t = stem.from + (1 - stem.from) * share;
    const { at, angle } = pointAt(stem.curve, t);
    const side = index % 2 === 0 ? -1 : 1;
    // Short at the root, longest a third of the way up, shortest at the tip.
    const swell = Math.sin(Math.PI * (0.22 + 0.7 * share)) * 0.86 + 0.14;
    const length = stem.size * (last ? 0.5 : swell);

    return {
      at,
      turn: round(last ? angle : angle + side * (spread[0] - spread[1] * share)),
      length,
      width: length * width,
      delay: stem.delay + 0.35 + t * 0.9,
    };
  });
}

/** Seconds from the first stem starting to the last leaf opening, roughly. */
const GROWTH = 1.8;

/** When a part starts: seconds on a clock, and 0 to 1 when scrolling drives it. */
const starts = (delay: number) =>
  ({
    animationDelay: `${delay.toFixed(2)}s`,
    "--at": Math.min(1, delay / GROWTH).toFixed(2),
  }) as React.CSSProperties;

export function Plant({ name, className }: { name: PlantName; className: string }) {
  const species: Species = SPECIES[name];

  return (
    <svg
      viewBox="0 0 360 780"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute overflow-visible ${className}`}
    >
      {species.stems.map((stem, index) => {
        const [a, b, c, d] = stem.curve;
        return (
          <g key={index}>
            <path
              d={`M${a.join(" ")}C${b.join(" ")} ${c.join(" ")} ${d.join(" ")}`}
              pathLength={1}
              className="fl-stem"
              style={starts(stem.delay)}
            />
            {leavesOf(stem, species).map((leaf, position) => (
              <g key={position} transform={`translate(${leaf.at.join(" ")}) rotate(${leaf.turn})`}>
                <g className="fl-leaf" style={starts(leaf.delay)}>
                  <path d={leafPath(leaf.length, leaf.width)} />
                  <path d={`M0 0H${round(leaf.length * 0.86)}`} className="fl-leaf-vein" />
                </g>
              </g>
            ))}
            {index > 0 && <circle cx={a[0]} cy={a[1]} r={5.5} className="fl-commit" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Placed from the centre outwards, so a narrower window crops the plants
    rather than pushing them under the words. */
export function HeroBranches() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 hidden h-[860px] overflow-hidden md:block"
    >
      <Plant name="broad" className="right-[calc(50%+400px)] top-[40px] h-[780px] w-[360px]" />
      <Plant name="fern" className="left-[calc(50%+400px)] top-[40px] h-[780px] w-[360px]" />
    </div>
  );
}
