import Link from "@/components/Link";
import { ForkLeafMark } from "@/components/Brand";
import { SiteShell } from "@/components/SiteShell";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-2xl px-6 py-24 text-center sm:py-32">
        <ForkLeafMark className="mx-auto h-10 w-10 text-[var(--fl-accent)]" />
        <h1 className="mt-6 text-balance text-[2.5rem] font-medium leading-[1.05] tracking-[-0.04em] sm:text-[3.5rem]">
          There is no page here
        </h1>
        <p className="mt-5 text-[17px] leading-relaxed text-[var(--fl-muted)]">
          The address may be mistyped, or the page has moved. Your notes are not affected.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/editor" className="fl-btn fl-btn-primary">
            Open the editor
          </Link>
          <Link href="/docs" className="fl-btn fl-btn-ghost">
            Read the docs
          </Link>
          <Link href="/" className="fl-btn fl-btn-ghost">
            Home
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
