import Link from "@/components/Link";
import { SectionHeading } from "./SectionHeading";

/**
 * What else there is, one line a job.
 *
 * The full inventory is `/features`, grouped and searchable. It used to be
 * here as well, and made the home page fifteen screens long to say it twice.
 */
const JOBS: { name: string; title: string; href: string }[] = [
  { name: "Write", title: "Three editors over one file", href: "/docs/editor" },
  { name: "Connect", title: "A notebook, not a pile of files", href: "/docs/getting-started" },
  { name: "Diagram", title: "Mermaid, without learning Mermaid", href: "/docs/diagrams" },
  { name: "Sync", title: "Git, doing the part git is good at", href: "/docs/sync" },
  { name: "Ship", title: "Getting it back out again", href: "/docs/export" },
];

export function Toolkit() {
  return (
    <section
      id="toolkit"
      className="fl-anchor mx-auto grid w-full max-w-6xl gap-12 fl-gutter py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16"
    >
      <div>
        <SectionHeading
          title="And everything around the writing"
          body="All of it is in the app today. Notes, study and export work without an account; GitHub adds backup, history and publishing."
        />
        <Link href="/features" className="fl-btn fl-btn-ghost mt-8 !rounded-full !px-6">
          See every feature
        </Link>
      </div>

      <ul className="border-t border-[var(--fl-border)]">
        {JOBS.map((job) => (
          <li key={job.name} className="border-b border-[var(--fl-border)]">
            <Link
              href={job.href}
              className="group grid items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
            >
              <span className="font-display font-medium text-[1.6rem] leading-none tracking-[-0.03em] text-[var(--fl-text)] transition-colors group-hover:text-[var(--fl-accent)]">
                {job.name}
              </span>
              <span className="text-[16px] text-[var(--fl-muted)]">{job.title}</span>
              <span
                aria-hidden="true"
                className="hidden text-[var(--fl-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--fl-accent)] sm:block"
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
