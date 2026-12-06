/**
 * The heading every landing section below the fold shares.
 *
 * Lived in HowItWorks until the scroll story replaced it; it was always a
 * shared piece rather than part of that section, so it now sits on its own.
 *
 * Set in the serif, like the hero, the tour and the closing call to action.
 * It used to be the sans at `font-semibold`, which meant a reader scrolling
 * the home page met two different voices at the same size, alternating:
 * serif for the hero and the tour, sans for everything between them. The
 * serif is the distinctive thing about this page, and half of it had the
 * distinctive thing switched off. One face for display, one for the
 * interface — that is the whole rule.
 */
export function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--fl-accent)]">
        {eyebrow}
      </p>
      <h2 className="mt-3 font-serif text-[2.25rem] font-normal leading-[1.04] tracking-[-0.02em] text-[var(--fl-text)] sm:text-[2.875rem]">
        {title}
      </h2>
      {body && <p className="mt-4 text-[17px] leading-relaxed text-[var(--fl-muted)]">{body}</p>}
    </div>
  );
}
