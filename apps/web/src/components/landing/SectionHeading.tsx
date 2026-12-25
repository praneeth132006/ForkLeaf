/**
 * The heading every landing section below the fold shares.
 *
 * Set in the serif, like the hero, the tour and the closing call to action:
 * one face for display, one for the interface. It carries no small label above
 * it. Ten sections each announcing their own name in capitals read as a form
 * rather than a page, and every title here already says what it is about.
 */
export function SectionHeading({
  title,
  body,
  className = "max-w-3xl",
}: {
  title: string;
  body?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className="text-balance font-serif text-[clamp(2.4rem,5vw,3.75rem)] font-normal leading-[1] tracking-[-0.022em] text-[var(--fl-text)]">
        {title}
      </h2>
      {body && (
        <p className="mt-5 max-w-2xl text-pretty text-[17px] leading-relaxed text-[var(--fl-muted)]">
          {body}
        </p>
      )}
    </div>
  );
}
