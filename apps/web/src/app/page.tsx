import { Suspense } from "react";
import { githubOAuthConfigured } from "@/lib/session";
import { HomeError } from "@/components/landing/HomeError";
import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Tour } from "@/components/landing/Tour";
import { Toolkit } from "@/components/landing/Toolkit";
import { Why } from "@/components/landing/Why";
import { Ownership } from "@/components/landing/Ownership";
import { Faq, QUESTIONS } from "@/components/landing/Faq";
import { Support } from "@/components/landing/Support";
import { Pricing } from "@/components/landing/Pricing";
import { CallToAction } from "@/components/landing/CallToAction";
import { Footer } from "@/components/landing/Footer";
import {
  JsonLd,
  faqLd,
  organizationLd,
  softwareApplicationLd,
  websiteLd,
} from "@/components/JsonLd";

export const metadata = {
  title: { absolute: "ForkLeaf — Markdown notes stored in your own GitHub repo" },
  description:
    "A local-first Markdown workspace whose storage is a GitHub repository you own. Wikilinks, backlinks, full-text search, a visual Mermaid studio, offline editing and PDF/Word/HTML export — over plain .md files, with real commit history and no lock-in. Free and open source.",
  alternates: { canonical: "/" },
};

/**
 * The same page for everybody, so it is made once and cached.
 *
 * Somebody already signed in is sent to their dashboard by `proxy.ts` before
 * this is reached; `/?home=1` still shows it.
 */
export default function Home() {
  const githubAvailable = githubOAuthConfigured();

  // No overflow containment on the root, deliberately.
  //
  // It used to carry `overflow-x-clip` to catch the hero and call-to-action
  // glows, which are wider than the viewport on purpose. That silently broke
  // every anchor on the page: a clip container makes its descendants
  // unreachable to `scrollIntoView`, so the browser's own fragment handling and
  // React's alike changed the URL to `/#features` and then stayed exactly where
  // they were.
  //
  // The glows are clipped by the sections that own them instead, which is where
  // the clipping belonged in the first place.
  return (
    <div className="flex min-h-screen flex-col bg-[var(--fl-bg)] font-sans text-[var(--fl-text)]">
      <JsonLd
        data={[
          softwareApplicationLd(),
          organizationLd(),
          websiteLd(),
          faqLd(QUESTIONS.map(({ q, plain }) => ({ q, a: plain }))),
        ]}
      />
      <Nav githubAvailable={githubAvailable} />

      <Suspense fallback={null}>
        <HomeError />
      </Suspense>

      <main className="flex-1">
        {/* Argument, then inventory.

            The tour names the four jobs ForkLeaf does and gives each a chapter
            of the same shape, so the page reads as one system rather than a
            dozen unrelated cards. `Toolkit` then points at the full list, on a
            page of its own. */}
        <Hero githubAvailable={githubAvailable} />
        <Tour />
        <Toolkit />
        <Why />
        <Ownership />
        <Pricing />
        <Faq />
        <Support />
        <CallToAction githubAvailable={githubAvailable} />
      </main>

      <Footer />
    </div>
  );
}
