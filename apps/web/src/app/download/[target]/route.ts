import { type NextRequest } from "next/server";
import { REPO_URL } from "@/lib/constants";
import { RELEASES_URL, isDesktopTarget, pickAsset } from "@/lib/desktop-download";

/**
 * `/download/mac-arm64` and friends: a redirect to the newest installer.
 *
 * GitHub allows sixty anonymous API requests an hour per address, and every
 * visitor here shares the server's address, so the release list is kept in
 * memory for ten minutes. A new release shows up within that.
 */

const API_URL = REPO_URL.replace("https://github.com/", "https://api.github.com/repos/");
const FRESH_FOR_MS = 10 * 60 * 1000;

type Releases = Parameters<typeof pickAsset>[0];
let cached: { at: number; releases: Releases } | null = null;

async function releases(): Promise<Releases> {
  if (cached && Date.now() - cached.at < FRESH_FOR_MS) return cached.releases;
  const response = await fetch(`${API_URL}/releases?per_page=10`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "forkleaf-download" },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const list = (await response.json()) as Releases;
  cached = { at: Date.now(), releases: list };
  return list;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ target: string }> },
) {
  const { target } = await params;
  let destination = RELEASES_URL;

  if (isDesktopTarget(target)) {
    try {
      destination = pickAsset(await releases(), target) ?? RELEASES_URL;
    } catch {
      // GitHub unreachable or rate-limited: the releases page still works.
    }
  }

  // Kept by the CDN for as long as the release list is kept here, so most
  // downloads never reach this server.
  return new Response(null, {
    status: 302,
    headers: { Location: destination, "Cache-Control": "public, max-age=0, s-maxage=600" },
  });
}
