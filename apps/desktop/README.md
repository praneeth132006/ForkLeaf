# ForkLeaf desktop

ForkLeaf in its own window on macOS, Windows and Linux, built with
[Electron](https://www.electronjs.org/) and
[electron-builder](https://www.electron.build/).

The window loads the ForkLeaf site (`https://www.forkleaf.in` by default), so
the desktop app always has the same features as the web app. On top of that it
adds a dock or taskbar icon, a window that remembers its size and position, a
native menu, an offline page with a **Try again** button, and automatic updates
from GitHub releases. GitHub sign-in happens in your browser, which hands the
result back through a `forkleaf://` link; where the system cannot do that (an
AppImage, for example) it happens inside the window. Every other link opens in
your browser.

## Run it

```bash
pnpm install
pnpm --filter @forkleaf/desktop start          # against www.forkleaf.in
pnpm --filter @forkleaf/desktop start:local    # against a dev server on :3000
```

Set `FORKLEAF_URL` to point it at any other deployment.

## Build installers on your machine

```bash
cd apps/desktop
pnpm dist:mac:unsigned   # .dmg and .zip without an Apple certificate
pnpm dist:win            # .exe (on Windows)
pnpm dist:linux          # .AppImage and .deb (on Linux)
```

The installers land in `apps/desktop/release/`, which git ignores.

## Release a version

1. Set `version` in `apps/desktop/package.json`, for example `1.0.2`.
2. Commit and push, then tag that commit with the same number:

   ```bash
   git tag desktop-v1.0.2
   git push origin desktop-v1.0.2
   ```

3. The **Desktop release** workflow builds all three platforms and attaches
   the installers to a **draft** release. Check it on GitHub and press
   **Publish**. Installed apps pick up the new version on their next launch.

To try a build without releasing it, run the workflow by hand from the Actions
tab. The installers are kept as artifacts on that run.

## Signing (optional, but recommended)

Without an Apple certificate the Mac app is signed "ad hoc": macOS accepts it
as intact but says it could not verify the developer. To open it the first
time, go to **System Settings → Privacy & Security** and choose **Open
Anyway**. macOS will not let such an app replace itself, so it offers new
versions as a download. Never ship a Mac build with signing skipped altogether:
macOS calls that one "damaged" and offers no way past it. The release workflow
checks for this. Windows SmartScreen shows a warning for unsigned installers.
To sign, add these repository secrets and the workflow uses them:

| Secret                                                           | What it is                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| `MAC_CERTIFICATE_P12_BASE64`, `MAC_CERTIFICATE_PASSWORD`         | A "Developer ID Application" certificate, base64-encoded |
| `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`       | For notarisation (Apple Developer Program, $99 a year)   |
| `WINDOWS_CERTIFICATE_PFX_BASE64`, `WINDOWS_CERTIFICATE_PASSWORD` | A Windows code-signing certificate                       |

## The repository must be public for downloads

The download links and the updater read GitHub releases. If
`praneeth132006/ForkLeaf` is private, people cannot download the installers.
Either make the repository public or publish releases to a separate public
repository by changing `build.publish` in `package.json`.
