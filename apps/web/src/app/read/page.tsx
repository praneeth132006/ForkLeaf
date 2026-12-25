import { ReadWindow } from "@/components/ReadWindow";

export const metadata = {
  title: "A shared note",
  robots: { index: false },
};

/**
 * Rendered per request, like the editor: it draws a note a stranger wrote, so
 * it gets the strict nonce-based CSP in `src/proxy.ts`.
 */
export const dynamic = "force-dynamic";

/** A note held in the link itself, read without an account. */
export default function ReadPage() {
  return <ReadWindow />;
}
