"use client";

import Link from "@/components/Link";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { useSignedIn } from "@/hooks/useSignedIn";
import { GitHubGlyph } from "./GitHubGlyph";

/** The header's one button that depends on who is reading. */
export function NavAccount({ githubAvailable }: { githubAvailable: boolean }) {
  const signedIn = useSignedIn();
  if (signedIn) {
    return (
      <Link href="/dashboard" className="fl-btn fl-btn-primary !px-4 !py-2 !text-sm">
        Dashboard
      </Link>
    );
  }
  if (!githubAvailable) return null;
  return (
    <a
      href={GITHUB_SIGN_IN_URL}
      data-place="header"
      className="fl-btn fl-btn-primary !px-4 !py-2 !text-sm"
    >
      <GitHubGlyph />
      Sign in
    </a>
  );
}
