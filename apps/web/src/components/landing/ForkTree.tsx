import React from "react";

/**
 * The trees on the home page: the name, drawn.
 *
 * A fork is a GitHub fork and a leaf is a repository, so each tree is a fork
 * graph. The lines are history, drawn in lanes the way git draws them; the
 * dots are commits; an open circle is where somebody forked; and every line
 * ends in one leaf with a repository's name on it.
 *
 * They are coloured like a cyanotype, the blue print botanists made of a
 * specimen so that a record would outlast the plant, which is the headline's
 * own claim.
 *
 * Drawn rather than fetched: every shape is worked out here on the server, so
 * there is no image to load and the colours follow the theme.
 */

interface Fork {
  /** The repository named on the leaf. */
  repo: string;
  /** The line it forks from: -1 for the trunk, or an earlier fork's index. */
  of: number;
  /** Where it leaves that line. */
  at: number;
  /** The lane it moves across to. */
  lane: number;
  /** Where the lane stops and the leaf begins. */
  top: number;
  /** The leaf's direction in degrees: 0 is right, -90 is up. */
  turn: number;
  size: number;
}

interface Tree {
  lane: number;
  repo: string;
  top: number;
  turn: number;
  size: number;
  forks: readonly Fork[];
}

/** How far a line climbs while it crosses from one lane to the next. */
const CROSSING = 84;
const ROOT = 780;

const TREES = {
  notes: {
    lane: 150,
    repo: "notes",
    top: 172,
    turn: -74,
    size: 140,
    forks: [
      { repo: "handbook", of: -1, at: 640, lane: 236, top: 452, turn: -34, size: 142 },
      { repo: "thesis", of: -1, at: 520, lane: 82, top: 372, turn: -118, size: 122 },
      { repo: "field-log", of: -1, at: 408, lane: 216, top: 262, turn: -30, size: 150 },
      { repo: "recipes", of: -1, at: 312, lane: 96, top: 206, turn: -124, size: 112 },
    ],
  },
  study: {
    lane: 196,
    repo: "study",
    top: 150,
    turn: -104,
    size: 132,
    forks: [
      { repo: "runbooks", of: -1, at: 668, lane: 112, top: 500, turn: -146, size: 134 },
      { repo: "reading", of: -1, at: 560, lane: 262, top: 408, turn: -62, size: 132 },
      { repo: "journal", of: -1, at: 440, lane: 124, top: 308, turn: -148, size: 138 },
      { repo: "lectures", of: -1, at: 330, lane: 258, top: 218, turn: -56, size: 128 },
    ],
  },
  /** A fork of a fork: the outer lane leaves the second line, not the trunk. */
  team: {
    lane: 120,
    repo: "wiki",
    top: 196,
    turn: -100,
    size: 136,
    forks: [
      { repo: "roadmap", of: -1, at: 650, lane: 206, top: 322, turn: -70, size: 142 },
      { repo: "specs", of: 0, at: 520, lane: 278, top: 402, turn: -52, size: 116 },
      { repo: "minutes", of: -1, at: 470, lane: 58, top: 352, turn: -112, size: 118 },
    ],
  },
  /** Low and wide: every leaf is in the top third, clear of cards laid below. */
  crown: {
    lane: 180,
    repo: "notes",
    top: 140,
    turn: -86,
    size: 116,
    forks: [
      { repo: "handbook", of: -1, at: 330, lane: 92, top: 204, turn: -122, size: 122 },
      { repo: "recipes", of: -1, at: 384, lane: 268, top: 196, turn: -54, size: 122 },
      { repo: "journal", of: -1, at: 438, lane: 2, top: 226, turn: -146, size: 116 },
      { repo: "roadmap", of: -1, at: 492, lane: 356, top: 220, turn: -30, size: 116 },
    ],
  },
} satisfies Record<string, Tree>;

export type TreeName = keyof typeof TREES;

const round = (value: number) => Math.round(value * 10) / 10;

/** A leaf lying along the x axis with its stalk at the origin. */
function leafPath(length: number): string {
  const width = length * 0.44;
  const at = (x: number, y: number) => `${round(length * x)} ${round(width * y)}`;
  return `M0 0C${at(0.18, -0.68)} ${at(0.66, -0.66)} ${round(length)} 0C${at(0.66, 0.66)} ${at(0.18, 0.68)} 0 0Z`;
}

/** Seconds from the trunk starting to the last leaf opening, roughly. */
const GROWTH = 2;

/** When a part starts: seconds on a clock, and 0 to 1 when scrolling drives it. */
const starts = (delay: number) =>
  ({
    animationDelay: `${delay.toFixed(2)}s`,
    "--at": Math.min(1, delay / GROWTH).toFixed(2),
  }) as React.CSSProperties;

/** When the growing trunk reaches a height. */
const reaches = (y: number) => ((ROOT - y) / ROOT) * 1.1;

/** Commits every so often up a straight piece of line. */
function commitsBetween(bottom: number, top: number, taken: readonly number[]): number[] {
  const dots: number[] = [];
  for (let y = bottom; y >= top; y -= 46) {
    if (taken.every((other) => Math.abs(other - y) > 18)) dots.push(y);
  }
  return dots;
}

/** One repository. The name lies along the vein and always reads left to right. */
function Leaf({
  x,
  y,
  turn,
  size,
  repo,
  delay,
}: {
  x: number;
  y: number;
  turn: number;
  size: number;
  repo: string;
  delay: number;
}) {
  const leftward = Math.cos((turn * Math.PI) / 180) < 0;
  const middle = round(size * 0.48);

  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <g className="fl-leaf" style={starts(delay)}>
        <path d={leafPath(size)} />
        <path d={`M0 0H${round(size * 0.9)}`} className="fl-leaf-vein" />
        <text
          x={leftward ? -middle : middle}
          y={-5}
          textAnchor="middle"
          transform={leftward ? "rotate(180)" : undefined}
          className="fl-leaf-name"
        >
          {repo}
        </text>
      </g>
    </g>
  );
}

export function ForkTree({
  name,
  className,
  mirror = false,
}: {
  name: TreeName;
  className: string;
  /** Turned to face the other way; the names still read left to right. */
  mirror?: boolean;
}) {
  const tree: Tree = TREES[name];
  const across = (x: number) => (mirror ? 360 - x : x);
  const facing = (turn: number) => (mirror ? -180 - turn : turn);

  const laneOf = (index: number) => (index < 0 ? tree.lane : tree.forks[index]!.lane);
  const forksFrom = (index: number) =>
    tree.forks.filter((fork) => fork.of === index).map((fork) => fork.at);

  const trunk = across(tree.lane);

  return (
    <svg
      viewBox="0 0 360 780"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute overflow-visible ${className}`}
    >
      <path
        d={`M${trunk} ${ROOT}V${tree.top}`}
        pathLength={1}
        className="fl-stem"
        style={starts(0)}
      />
      {commitsBetween(ROOT - 40, tree.top + 24, forksFrom(-1)).map((y) => (
        <circle key={y} cx={trunk} cy={y} r={3} className="fl-dot" style={starts(reaches(y))} />
      ))}

      {tree.forks.map((fork, index) => {
        const from = across(laneOf(fork.of));
        const to = across(fork.lane);
        const bend = fork.at - CROSSING;
        const middle = fork.at - CROSSING / 2;
        const delay = reaches(fork.at);

        return (
          <g key={fork.repo}>
            <path
              d={`M${from} ${fork.at}C${from} ${middle} ${to} ${middle} ${to} ${bend}V${fork.top}`}
              pathLength={1}
              className="fl-stem"
              style={starts(delay)}
            />
            {commitsBetween(bend, fork.top + 16, forksFrom(index)).map((y) => (
              <circle key={y} cx={to} cy={y} r={3} className="fl-dot" style={starts(delay + 0.4)} />
            ))}
            <Leaf
              x={to}
              y={fork.top}
              turn={facing(fork.turn)}
              size={fork.size}
              repo={fork.repo}
              delay={delay + 0.5}
            />
            <circle cx={from} cy={fork.at} r={6} className="fl-commit" style={starts(delay)} />
          </g>
        );
      })}

      <Leaf
        x={trunk}
        y={tree.top}
        turn={facing(tree.turn)}
        size={tree.size}
        repo={tree.repo}
        delay={1.1}
      />
    </svg>
  );
}

/** Placed from the centre outwards, so a narrower window crops the trees
    rather than pushing them under the words. */
export function HeroTrees() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 hidden h-[860px] overflow-hidden [mask-image:linear-gradient(#000_65%,transparent_94%)] md:block"
    >
      <ForkTree name="notes" className="right-[calc(50%+400px)] top-[40px] h-[780px] w-[360px]" />
      <ForkTree name="study" className="left-[calc(50%+400px)] top-[40px] h-[780px] w-[360px]" />
    </div>
  );
}
