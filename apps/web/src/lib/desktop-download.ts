import { REPO_URL } from "@/lib/constants";

/**
 * Where the desktop app's installers are, for each kind of computer.
 *
 * The installers are attached to GitHub releases by the Desktop release
 * workflow, with the version in each file name. Linking to one file would mean
 * editing the site for every release, so `/download/<target>` asks GitHub for
 * the newest published release and sends the visitor to the matching file.
 */

export const DESKTOP_TARGETS = {
  "mac-arm64": { label: "macOS (Apple silicon)", pattern: /-mac-arm64\.dmg$/ },
  "mac-x64": { label: "macOS (Intel)", pattern: /-mac-x64\.dmg$/ },
  "windows-x64": { label: "Windows", pattern: /-windows-x64\.exe$/ },
  "windows-arm64": { label: "Windows on Arm", pattern: /-windows-arm64\.exe$/ },
  "linux-appimage": { label: "Linux (AppImage)", pattern: /-linux-(x86_64|x64)\.AppImage$/ },
  "linux-deb": { label: "Linux (.deb)", pattern: /-linux-(amd64|x64)\.deb$/ },
} as const;

export type DesktopTarget = keyof typeof DESKTOP_TARGETS;

export function isDesktopTarget(value: string): value is DesktopTarget {
  return Object.hasOwn(DESKTOP_TARGETS, value);
}

/** Every release, for when no single file can be picked. */
export const RELEASES_URL = `${REPO_URL}/releases`;

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

/**
 * The newest release that carries desktop installers.
 *
 * Not GitHub's "latest" release on its own: the repository may also publish
 * other releases, so the newest few are read and the first with an installer
 * wins. Drafts are invisible to an anonymous request, which is what keeps an
 * unpublished build off the site.
 */
export function pickAsset(
  releases: { draft?: boolean; prerelease?: boolean; assets?: ReleaseAsset[] }[],
  target: DesktopTarget,
): string | null {
  const { pattern } = DESKTOP_TARGETS[target];
  for (const release of releases) {
    if (release.draft || release.prerelease) continue;
    const asset = release.assets?.find((candidate) => pattern.test(candidate.name));
    if (asset) return asset.browser_download_url;
  }
  return null;
}
