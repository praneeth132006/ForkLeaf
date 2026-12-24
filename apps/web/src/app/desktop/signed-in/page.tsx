import Link from "next/link";
import { ForkLeafMark } from "@/components/Brand";
import { OpenDesktopApp } from "@/components/OpenDesktopApp";
import { SiteShell } from "@/components/SiteShell";
import { readDesktopCode } from "@/lib/session";

export const metadata = { title: "Signed in", robots: { index: false } };

/** Where the browser lands after signing in for the desktop app. */
export default async function DesktopSignedInPage() {
  const code = await readDesktopCode();

  return (
    <SiteShell>
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <ForkLeafMark className="mx-auto h-10 w-10" />
        {code ? (
          <>
            <h1 className="mt-5 text-[26px] font-semibold tracking-tight">You are signed in</h1>
            <p className="mb-6 mt-2 text-[15px] leading-relaxed text-[var(--fl-muted)]">
              Your browser may ask whether to open ForkLeaf. After that, you can close this page.
            </p>
            <OpenDesktopApp href={`forkleaf://signed-in?code=${encodeURIComponent(code)}`} />
          </>
        ) : (
          <>
            <h1 className="mt-5 text-[26px] font-semibold tracking-tight">
              This sign-in has expired
            </h1>
            <p className="mb-6 mt-2 text-[15px] leading-relaxed text-[var(--fl-muted)]">
              Go back to the ForkLeaf app and choose Continue with GitHub again.
            </p>
            <Link href="/editor" className="fl-btn fl-btn-ghost">
              Use ForkLeaf in this browser
            </Link>
          </>
        )}
      </div>
    </SiteShell>
  );
}
