import Link from "next/link";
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
    <section id="toolkit" className="fl-anchor mx-auto w-full max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="The toolkit"
        title="And everything around the writing"
        body="All of it is in the app today. Notes, study and export work without an account; GitHub adds backup, history and publishing."
      />
      <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {JOBS.map((job) => (
          <li key={job.name}>
            <Link
              href={job.href}
              className="fl-card block h-full p-5 transition-colors hover:border-[var(--fl-border-strong)]"
            >
              <span className="block text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--fl-accent)]">
                {job.name}
              </span>
              <span className="mt-2 block text-[15.5px] font-medium leading-snug text-[var(--fl-text)]">
                {job.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-center">
        <Link href="/features" className="fl-btn fl-btn-ghost !rounded-full !px-6">
          See every feature
        </Link>
      </p>
    </section>
  );
}
