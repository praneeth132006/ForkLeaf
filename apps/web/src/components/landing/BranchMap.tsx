"use client";

import React, { useEffect, useRef, useState } from "react";
import { branchMap, route, type Drawing, type Tone } from "./branch-map";

/**
 * The home page's branches: the name, drawn down the whole page.
 *
 * Main starts under the header and ends at the last button. Everything the page
 * shows is a branch of it, with commits, that is merged before the page moves
 * on. `branch-map.ts` decides where the lines go; this measures the page for
 * it, and draws the answer over the top.
 *
 * It is decoration. It takes no clicks, a screen reader never meets it, and
 * without JavaScript the page is simply missing its lines.
 */

/** What each slide of the hero's preview is, as a branch. */
const SLIDES: Record<string, { branch: string; commits: string[] }> = {
  write: { branch: "write", commits: ["Draft in rich text", "Check the source", "Save"] },
  links: { branch: "links", commits: ["Link two notes", "Preview on hover", "List the backlinks"] },
  blame: { branch: "blame", commits: ["Read the history", "Date each line", "Name the author"] },
  run: { branch: "run-code", commits: ["Add a code block", "Run it", "Keep the output"] },
  search: { branch: "search", commits: ["Index every word", "Rank the matches", "Work offline"] },
  diagram: { branch: "diagram", commits: ["Draw the boxes", "Join them up", "Save as text"] },
  publish: { branch: "publish", commits: ["Pick a folder", "Build the page", "Put it online"] },
};

const TONES: Tone[] = ["b", "c", "d", "e"];

/** Room for branches either side. Matches `.fl-gutter`. */
const WIDE = 1180;

interface Measured {
  width: number;
  height: number;
  slide: string;
  /** Where the deep full-width sections are: main is white across them. */
  plates: { top: number; height: number }[];
  map: Drawing;
}

function measure(page: HTMLElement): Measured | null {
  const origin = page.getBoundingClientRect();
  const box = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left - origin.left,
      right: rect.right - origin.left,
      top: rect.top - origin.top,
      bottom: rect.bottom - origin.top,
    };
  };

  const row = page.querySelector('[data-map="hero-row"]');
  const end = page.querySelector('[data-map="end"]');
  const tour = page.querySelector("#tour");
  const scene = page.querySelector("[data-scene]");
  const app = scene?.querySelector('[role="img"]');
  if (!row || !end || !tour || !scene || !app) return null;

  const wide = window.innerWidth >= WIDE;
  const frame = box(app);
  const slide = scene.getAttribute("data-scene") ?? "write";
  const tabs = [...scene.querySelectorAll('[role="tab"]')];
  const at = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");

  return {
    width: origin.width,
    height: origin.height,
    slide,
    plates: [...page.querySelectorAll(":scope > .fl-plate")].map((plate) => {
      const { top, bottom } = box(plate);
      return { top, height: bottom - top };
    }),
    map: branchMap({
      width: origin.width,
      left: frame.left,
      right: frame.right,
      wide,
      heroRow: box(row).bottom - (wide ? 78 : 40),
      frame,
      slide: {
        ...(SLIDES[slide] ?? SLIDES.write!),
        tone: TONES[Math.max(0, at) % TONES.length]!,
      },
      jobsRow: box(tour).top + 4,
      jobs: [...page.querySelectorAll<HTMLElement>("[data-branch]")].map((list, n) => ({
        branch: list.dataset.branch!,
        tone: TONES[n % TONES.length]!,
        items: [...list.children].map(box),
      })),
      end: [origin.width / 2, box(end).bottom],
    }),
  };
}

export function BranchMap() {
  const host = useRef<HTMLDivElement>(null);
  const lit = useRef<SVGRectElement>(null);
  const [drawing, setDrawing] = useState<Measured | null>(null);

  useEffect(() => {
    const page = host.current?.parentElement;
    if (!page) return;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setDrawing(measure(page)));
    };

    const size = new ResizeObserver(update);
    size.observe(page);
    const slides = new MutationObserver(update);
    const scene = page.querySelector("[data-scene]");
    if (scene) slides.observe(scene, { attributes: true, attributeFilter: ["data-scene"] });
    void document.fonts?.ready.then(update);

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      slides.disconnect();
    };
  }, []);

  // The lines fill in as the page is read. Reduced motion has them all filled.
  const ready = drawing !== null;
  useEffect(() => {
    const page = host.current?.parentElement;
    if (!page || !ready) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fill = () => {
      const read = window.innerHeight * 0.75 - page.getBoundingClientRect().top;
      const height = still.matches ? page.offsetHeight : Math.max(window.innerHeight, read);
      lit.current?.setAttribute("height", String(height));
    };
    fill();
    window.addEventListener("scroll", fill, { passive: true });
    window.addEventListener("resize", fill);
    still.addEventListener("change", fill);

    return () => {
      window.removeEventListener("scroll", fill);
      window.removeEventListener("resize", fill);
      still.removeEventListener("change", fill);
    };
  }, [ready]);

  return (
    <div ref={host} aria-hidden="true" className="fl-map">
      {drawing && (
        <>
          <svg width={drawing.width} height={drawing.height} fill="none">
            <defs>
              <clipPath id="fl-map-lit">
                <rect ref={lit} width={drawing.width} height="0" />
              </clipPath>
              <clipPath id="fl-map-plates">
                {drawing.plates.map((plate) => (
                  <rect key={plate.top} y={plate.top} width={drawing.width} height={plate.height} />
                ))}
              </clipPath>
            </defs>

            {/* Every line goes under every joint. Otherwise the end of a branch
                shows inside the ring it meets. */}
            <Layers>
              <Lines map={drawing.map} />
            </Layers>
            <g key={`lines-${drawing.slide}`} className="fl-map-live">
              <Lines map={drawing.map} live />
            </g>
            <Layers>
              <Stops map={drawing.map} />
            </Layers>
            <g key={`stops-${drawing.slide}`} className="fl-map-live">
              <Stops map={drawing.map} live />
            </g>
          </svg>

          {drawing.map.labels.map((label) => (
            <span
              key={`${label.live ? drawing.slide : ""} ${label.text}`}
              className={label.kind === "branch" ? "fl-map-name" : "fl-map-note"}
              data-tone={label.tone}
              data-live={label.live ? "" : undefined}
              style={
                {
                  left: label.at[0],
                  top: label.at[1],
                  "--order": label.order ?? 0,
                  transform: `translate(${label.anchor === "middle" ? "-50%" : "0"}, -50%)`,
                } as React.CSSProperties
              }
            >
              {label.text}
            </span>
          ))}
        </>
      )}
    </div>
  );
}

/** The same marks twice, faint and then lit as far as has been read, each with
 *  its own colours where it crosses a plate. */
function Layers({ children }: { children: React.ReactNode }) {
  const marks = (
    <>
      {children}
      <g clipPath="url(#fl-map-plates)" className="fl-map-plate">
        {children}
      </g>
    </>
  );

  return (
    <>
      <g className="fl-map-ahead">{marks}</g>
      <g clipPath="url(#fl-map-lit)">{marks}</g>
    </>
  );
}

function Lines({ map, live = false }: { map: Drawing; live?: boolean }) {
  return map.lines
    .filter((line) => Boolean(line.live) === live)
    .map((line, i) => (
      <path
        key={i}
        d={route(line.points, line.radius)}
        className={line.tone === "a" ? "fl-map-main" : undefined}
        data-tone={line.tone}
        pathLength={live ? 1 : undefined}
      />
    ));
}

/** How far the shared station reaches past the outer lines. */
const CAP = 10;

function Stops({ map, live = false }: { map: Drawing; live?: boolean }) {
  return (
    <>
      {!live && map.station && (
        <rect
          x={map.station.x - CAP}
          y={map.station.top - CAP}
          width={CAP * 2}
          height={map.station.bottom - map.station.top + CAP * 2}
          rx={CAP}
          data-tone="a"
        />
      )}
      {map.stops
        .filter((stop) => Boolean(stop.live) === live)
        .map((stop, i) => (
          <circle
            key={i}
            cx={stop.at[0]}
            cy={stop.at[1]}
            className={`fl-map-${stop.kind}`}
            data-tone={stop.tone}
            style={{ "--order": stop.order ?? 0 } as React.CSSProperties}
          />
        ))}
    </>
  );
}
