import type { ReactNode } from "react";

/** The heading over each part of the dashboard, with a line under it if it needs one. */
export function SectionTitle({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="text-[17px] font-semibold text-[var(--fl-text)]">{children}</h2>
      {note && <p className="mt-0.5 text-[13px] text-[var(--fl-muted)]">{note}</p>}
    </div>
  );
}
