import { describe, expect, it } from "vitest";
import { isDesktopTarget, pickAsset } from "./desktop-download";

const asset = (name: string) => ({ name, browser_download_url: `https://example.test/${name}` });

/** The file names the Desktop release workflow attaches, for one version. */
const v1 = [
  asset("ForkLeaf-1.0.0-mac-arm64.dmg"),
  asset("ForkLeaf-1.0.0-mac-arm64.zip"),
  asset("ForkLeaf-1.0.0-mac-x64.dmg"),
  asset("ForkLeaf-1.0.0-windows-x64.exe"),
  asset("ForkLeaf-1.0.0-windows-arm64.exe"),
  asset("ForkLeaf-1.0.0-linux-x86_64.AppImage"),
  asset("ForkLeaf-1.0.0-linux-amd64.deb"),
  asset("latest-mac.yml"),
];

describe("pickAsset", () => {
  it("finds the installer for each kind of computer", () => {
    const releases = [{ assets: v1 }];
    expect(pickAsset(releases, "mac-arm64")).toMatch(/mac-arm64\.dmg$/);
    expect(pickAsset(releases, "mac-x64")).toMatch(/mac-x64\.dmg$/);
    expect(pickAsset(releases, "windows-x64")).toMatch(/windows-x64\.exe$/);
    expect(pickAsset(releases, "windows-arm64")).toMatch(/windows-arm64\.exe$/);
    expect(pickAsset(releases, "linux-appimage")).toMatch(/\.AppImage$/);
    expect(pickAsset(releases, "linux-deb")).toMatch(/\.deb$/);
  });

  it("never offers a draft or a prerelease", () => {
    const releases = [
      { draft: true, assets: v1 },
      { prerelease: true, assets: v1 },
    ];
    expect(pickAsset(releases, "mac-arm64")).toBeNull();
  });

  it("skips a newer release that has no installer for this computer", () => {
    const releases = [{ assets: [asset("ForkLeaf-1.1.0-mac-arm64.dmg")] }, { assets: v1 }];
    expect(pickAsset(releases, "mac-arm64")).toMatch(/1\.1\.0-mac-arm64/);
    expect(pickAsset(releases, "windows-x64")).toMatch(/1\.0\.0-windows-x64/);
  });
});

describe("isDesktopTarget", () => {
  it("accepts only the known targets", () => {
    expect(isDesktopTarget("mac-arm64")).toBe(true);
    expect(isDesktopTarget("toString")).toBe(false);
    expect(isDesktopTarget("../etc")).toBe(false);
  });
});
