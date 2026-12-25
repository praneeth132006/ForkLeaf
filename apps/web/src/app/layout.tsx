import { ComposingGuard } from "@/components/ComposingGuard";
import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/hooks/useTheme";
import { Analytics } from "@/components/Analytics";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
// KaTeX before our own styles, so the notebook's type and colours win where both speak.
import "katex/dist/katex.min.css";
import "./globals.css";

/**
 * One face for everything but code: headings, interface and notes.
 *
 * Hanken Grotesk is open and even at 13px and has enough character to carry a
 * headline at 80, so the site, the editor and a finished note read as one
 * thing. It is variable, and its italic is a drawn one, which matters where
 * `_emphasis_` is a keystroke away.
 */
const hankenGrotesk = Hanken_Grotesk({
  variable: "--font-hanken-grotesk",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Every relative URL below — canonicals, the generated Open Graph image —
  // resolves against this, so a shared link points at the site and not at
  // whichever deployment happened to render it.
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${SITE_TAGLINE}`,
    template: "%s · ForkLeaf",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "markdown notes",
    "markdown editor",
    "notes in GitHub",
    "local-first notes",
    "Obsidian alternative",
    "Notion alternative",
    "wikilinks",
    "Mermaid diagrams",
    "open source note taking",
    "digital garden",
  ],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    // No `url` here: every page inherits this block, and a site-wide `og:url`
    // would tell every share card that it is a link to the home page.
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  // Installable, and — once installed — registered with the operating system
  // as a handler for markdown files. See `app/manifest.ts`.
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ForkLeaf", statusBarStyle: "default" },
};

export const viewport = {
  // Matches --fl-bg in each theme so the mobile browser chrome never flashes a
  // colour the page itself does not use.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f8f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      // The inline script below writes `data-theme` before React hydrates, so
      // the server-rendered markup legitimately differs from the first client
      // paint. Without this, React logs a hydration mismatch every load.
      suppressHydrationWarning
      className={`${hankenGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* Applies the saved theme before first paint. Inline and blocking on
            purpose: loading it any later produces a visible flash of the wrong
            palette on every page load. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-[var(--fl-bg)] font-sans text-[var(--fl-text)]">
        {children}
        <Analytics />
        <ComposingGuard />
      </body>
    </html>
  );
}
