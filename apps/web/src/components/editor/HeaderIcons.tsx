import React from "react";

/**
 * The icons at the top of the editor, drawn as one set: a 20-unit grid, one
 * line weight, round ends, and the same corner everywhere.
 */
const PATHS = {
  search: "M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM13 13l3.75 3.75",
  study:
    "M5.5 6.5h9A1.5 1.5 0 0 1 16 8v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 15V8a1.5 1.5 0 0 1 1.5-1.5ZM6 3.75h8M7.5 11.5l1.75 1.75L12.75 9.75",
  history: "M3.5 10a6.5 6.5 0 1 0 2.1-4.8L3.5 7.1M3.5 3.6v3.5H7M10 6.5V10l2.5 1.6",
  share:
    "M5.5 9.25h9a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5v-4.5a1.5 1.5 0 0 1 1.5-1.5ZM10 12.5V3.25M6.9 6.1 10 3l3.1 3.1",
  export:
    "M4 13.25h12v2a1.5 1.5 0 0 1-1.5 1.5h-9a1.5 1.5 0 0 1-1.5-1.5ZM10 3.25v7M6.75 7.5 10 10.75l3.25-3.25",
  focus:
    "M7.5 7h5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM3.5 6.5V5A1.5 1.5 0 0 1 5 3.5h1.5M13.5 3.5H15A1.5 1.5 0 0 1 16.5 5v1.5M16.5 13.5V15a1.5 1.5 0 0 1-1.5 1.5h-1.5M6.5 16.5H5A1.5 1.5 0 0 1 3.5 15v-1.5",
  chat: "M5 3.75h10A1.75 1.75 0 0 1 16.75 5.5v6A1.75 1.75 0 0 1 15 13.25H9L5.5 16.5v-3.25H5a1.75 1.75 0 0 1-1.75-1.75v-6A1.75 1.75 0 0 1 5 3.75ZM7 7.25h6M7 9.9h3.5",
  assistant:
    "M8.5 3.5 10 7.75 14.25 9.25 10 10.75 8.5 15 7 10.75 2.75 9.25 7 7.75ZM15 12.75v4M13 14.75h4",
  panel:
    "M5 3.75h10A1.75 1.75 0 0 1 16.75 5.5v9A1.75 1.75 0 0 1 15 16.25H5a1.75 1.75 0 0 1-1.75-1.75v-9A1.75 1.75 0 0 1 5 3.75ZM12.25 3.75v12.5",
  locked:
    "M5.75 9h8.5a1.25 1.25 0 0 1 1.25 1.25v5a1.25 1.25 0 0 1-1.25 1.25h-8.5a1.25 1.25 0 0 1-1.25-1.25v-5A1.25 1.25 0 0 1 5.75 9ZM7 9V6.5a3 3 0 0 1 6 0V9M10 12v1.75",
  folder:
    "M3 6.25a1.5 1.5 0 0 1 1.5-1.5h3a1.5 1.5 0 0 1 1.2.6l.9 1.15h5.9a1.5 1.5 0 0 1 1.5 1.5v6.25a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5Z",
} as const;

export function HeaderIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-[18px] w-[18px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
