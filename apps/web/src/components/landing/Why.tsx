import { SectionHeading } from "./SectionHeading";
import { PositioningBlock } from "./Positioning";
import { ComparisonSummary } from "./Comparison";

/**
 * Why this rather than the thing you already use: by category, then by name.
 *
 * The short version. All nine questions, what they add up to and who ForkLeaf
 * suits are on `/compare`; in full here, this one section was three screens
 * long, in the middle of a page that still had its trust argument to make.
 *
 * Both anchors land: `#why` is this section, and `#compare` is on the table,
 * which is what the nav has always meant by it.
 */
export function Why() {
  return (
    <section id="why" className="fl-anchor mx-auto w-full max-w-6xl fl-gutter py-24">
      <SectionHeading
        title="Every other notes app is a rented room. This one is a deed."
        body="You already have somewhere to put notes, so here is the honest case for moving."
      />
      <PositioningBlock />
      <ComparisonSummary />
    </section>
  );
}
