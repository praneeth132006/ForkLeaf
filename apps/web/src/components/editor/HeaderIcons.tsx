import React from "react";

/**
 * The icons at the top of the editor, drawn as one set: a 20-unit grid, one
 * line weight, round ends, and a soft wash of the accent inside each shape.
 *
 * `body` is the shape that takes the wash, `lines` is drawn over it, and
 * `mark` is the small detail inside, in the accent itself.
 */
const ICONS = {
  search: { body: "M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z", lines: "M13 13l3.75 3.75" },
  history: {
    body: "M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z",
    mark: "M10 6.5V10l2.5 1.6",
  },
  share: {
    body: "M5.5 9.25h9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5v-4.5a1.5 1.5 0 0 1 1.5-1.5Z",
    lines: "M10 9.25V3.25M6.9 6.1 10 3l3.1 3.1",
    mark: "M10 9.5v3",
  },
  export: {
    body: "M4 13.25h12v2a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5Z",
    lines: "M10 3.25v7M6.75 7.5 10 10.75l3.25-3.25",
  },
  diagram: {
    body: "M7.75 3h4.5a1 1 0 0 1 1 1v2.5a1 1 0 0 1-1 1h-4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3.75 12.5h3.5a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1v-2.5a1 1 0 0 1 1-1ZM12.75 12.5h3.5a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1v-2.5a1 1 0 0 1 1-1Z",
    mark: "M10 7.75V10M5.5 12.25V11a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v1.25",
  },
  focus: {
    body: "M7.5 7h5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z",
    lines:
      "M3.5 6.5V5A1.5 1.5 0 0 1 5 3.5h1.5M13.5 3.5H15A1.5 1.5 0 0 1 16.5 5v1.5M16.5 13.5V15a1.5 1.5 0 0 1-1.5 1.5h-1.5M6.5 16.5H5A1.5 1.5 0 0 1 3.5 15v-1.5",
  },
  chat: {
    body: "M5 3.75h10A1.75 1.75 0 0 1 16.75 5.5v6A1.75 1.75 0 0 1 15 13.25H9L5.5 16.5v-3.25H5a1.75 1.75 0 0 1-1.75-1.75v-6A1.75 1.75 0 0 1 5 3.75Z",
    mark: "M7 7.25h6M7 9.9h3.5",
  },
  assistant: {
    body: "M8.5 3.5 10 7.75 14.25 9.25 10 10.75 8.5 15 7 10.75 2.75 9.25 7 7.75Z",
    lines: "M15 12.75v4M13 14.75h4",
  },
  panel: {
    body: "M5 3.75h10A1.75 1.75 0 0 1 16.75 5.5v9A1.75 1.75 0 0 1 15 16.25H5a1.75 1.75 0 0 1-1.75-1.75v-9A1.75 1.75 0 0 1 5 3.75Z",
    mark: "M12.25 4v12",
  },
  locked: {
    body: "M5.75 9h8.5a1.25 1.25 0 0 1 1.25 1.25v5a1.25 1.25 0 0 1-1.25 1.25h-8.5a1.25 1.25 0 0 1-1.25-1.25v-5A1.25 1.25 0 0 1 5.75 9Z",
    lines: "M7 9V6.5a3 3 0 0 1 6 0V9",
    mark: "M10 12v1.75",
  },
  folder: {
    body: "M3 6.25a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.2.6l.9 1.15h5.9a1.5 1.5 0 0 1 1.5 1.5v6.25a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5Z",
  },
  note: {
    body: "M5.5 3.25h9A1.5 1.5 0 0 1 16 4.75v10.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5V4.75a1.5 1.5 0 0 1 1.5-1.5Z",
    mark: "M7 7.25h6M7 10h6M7 12.75h3.5",
  },
} satisfies Record<string, { body: string; lines?: string; mark?: string }>;

export type HeaderIconName = keyof typeof ICONS;

export function HeaderIcon({
  name,
  className = "h-[18px] w-[18px]",
}: {
  name: HeaderIconName;
  className?: string;
}) {
  const { body, lines, mark }: { body: string; lines?: string; mark?: string } = ICONS[name];
  return (
    <svg
      viewBox="0 0 20 20"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className="fl-tint" d={body} />
      {lines && <path d={lines} />}
      {mark && <path d={mark} stroke="var(--fl-accent)" />}
    </svg>
  );
}
