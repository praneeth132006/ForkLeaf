/**
 * ForkLeaf as a desktop app.
 *
 * The window shows the same ForkLeaf that runs at forkleaf.in. The editor is
 * local-first already, notes live in the browser's storage and in the user's
 * own GitHub repository, and the server is what signs people in to GitHub,
 * so wrapping the site gives the downloaded app every feature on the day it
 * ships, with no second copy of the editor to keep in step.
 *
 * What the wrapper adds is what a site in a tab cannot do: a dock or taskbar
 * icon, a window that remembers where it was, a real menu (Copy and Paste on
 * macOS only work through one), a page that says "you're offline" instead of
 * a blank window, and updates that install themselves.
 *
 * Set FORKLEAF_URL to point the app at another deployment, or at
 * http://localhost:3000 while developing (`pnpm start:local`).
 */
import { app, BrowserWindow, Menu, dialog, nativeTheme, screen, session, shell } from "electron";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_URL = new URL(process.env.FORKLEAF_URL || "https://www.forkleaf.in");
const START_PATH = "/editor";
const OFFLINE_PAGE = join(HERE, "offline.html");
const ICON = join(HERE, "..", "build", "icon.png");

/**
 * Hosts allowed to load inside the window, besides ForkLeaf itself.
 *
 * Signing in normally happens in the user's own browser (see `startSignIn`).
 * Where the system cannot hand the answer back to the app, it happens here
 * instead, so GitHub's pages are allowed to load. Every other link opens in
 * the browser, where people expect a web page to be.
 */
const SIGN_IN_HOSTS = new Set(["github.com"]);

/**
 * What a page in the window may ask this computer for, and only ForkLeaf's own
 * pages. Electron says yes to every request from every page unless told
 * otherwise, and GitHub's sign-in pages load in this window too.
 */
const ALLOWED_PERMISSIONS = new Set([
  "clipboard-read",
  "clipboard-sanitized-write",
  "fileSystem",
  "fullscreen",
  "media", // voice notes: the microphone, never the camera
  "notifications",
]);

/** Only one ForkLeaf at a time: a second launch brings the first one forward. */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Windows and Linux hand a forkleaf:// link to a second launch; macOS sends
  // it as an event, which can arrive before the app is ready.
  app.on("second-instance", (_event, argv) => {
    bringForward();
    const link = argv.find((value) => value.startsWith(`${SCHEME}://`));
    if (link) void finishSignIn(link);
  });
  app.on("open-url", (event, url) => {
    event.preventDefault();
    void app.whenReady().then(() => finishSignIn(url));
  });

  app.whenReady().then(async () => {
    if (await moveToApplications()) return;
    if (app.isPackaged) app.setAsDefaultProtocolClient(SCHEME);
    // Run from source, the app is Electron's own bundle, and macOS shows that
    // bundle's logo: it ignores a window's `icon`. An installed app has its own.
    if (!app.isPackaged) app.dock?.setIcon(ICON);
    Menu.setApplicationMenu(buildMenu());
    limitPermissions();
    createWindow();
    checkForUpdates();

    // macOS: clicking the dock icon with no window open opens one.
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}

function limitPermissions() {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, answer, details) => {
    const camera = permission === "media" && details.mediaTypes?.includes("video");
    answer(!camera && ALLOWED_PERMISSIONS.has(permission) && isAppUrl(details.requestingUrl));
  });
  session.defaultSession.setPermissionCheckHandler(
    (_contents, permission, origin, details) =>
      ALLOWED_PERMISSIONS.has(permission) && details.mediaType !== "video" && isAppUrl(origin),
  );
}

/** The window, in front. Opens one if there is none, as macOS allows. */
function bringForward() {
  const [window] = BrowserWindow.getAllWindows();
  if (!window) return createWindow();
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  return window;
}

function createWindow(path = START_PATH) {
  const bounds = readBounds();
  const window = new BrowserWindow({
    width: bounds?.width ?? 1440,
    height: bounds?.height ?? 900,
    ...(bounds?.x !== undefined && bounds?.y !== undefined ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: 720,
    minHeight: 480,
    title: "ForkLeaf",
    show: false,
    // The app's own dark background, so the window never flashes white while
    // the first page loads.
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0b0b0c" : "#ffffff",
    icon: ICON,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  if (bounds?.maximized) window.maximize();
  // Shown when the first page is drawn, or after a moment regardless: on a
  // slow connection, waiting looked like the app had not opened at all.
  const showNow = () => {
    clearTimeout(waiting);
    if (!window.isDestroyed() && !window.isVisible()) window.show();
  };
  const waiting = setTimeout(showNow, 700);
  window.once("ready-to-show", showNow);

  let closing = false;
  window.on("close", () => {
    closing = true;
    saveBounds(window);
  });
  window.on("closed", () => clearTimeout(waiting));

  // The editor objects to being left while edits are waiting for GitHub. A
  // browser turns that into a question; Electron silently refuses, so the
  // window could not be closed, reloaded or quit and nothing said why. The
  // edits are already saved on this computer, so only closing is worth asking
  // about.
  window.webContents.on("will-prevent-unload", (event) => {
    if (!closing) return event.preventDefault();
    const choice = dialog.showMessageBoxSync(window, {
      type: "question",
      buttons: ["Close", "Keep Open"],
      defaultId: 0,
      cancelId: 1,
      message: "Some changes have not reached GitHub yet",
      detail: "They are saved on this computer and will be sent the next time ForkLeaf is open.",
    });
    if (choice === 0) event.preventDefault();
    else closing = false;
  });

  // A crashed page leaves an empty window. Load it again, but not for ever.
  let crashes = 0;
  window.webContents.on("render-process-gone", (_event, { reason }) => {
    if (reason === "clean-exit" || window.isDestroyed() || ++crashes > 3) return;
    window.webContents.reload();
  });

  window.webContents.on("context-menu", (_event, params) => showContextMenu(window, params));

  // Links that would open a new window: ForkLeaf pages stay here, the rest go
  // to the browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) {
      void window.loadURL(url);
    } else {
      openExternally(url);
    }
    return { action: "deny" };
  });

  // Navigation in place: the same rule.
  window.webContents.on("will-navigate", (event, url) => {
    if (isSignInStart(url) && signsInThroughBrowser()) {
      event.preventDefault();
      startSignIn(url);
      return;
    }
    if (isAppUrl(url) || isSignInUrl(url) || isOfflinePage(url)) return;
    event.preventDefault();
    openExternally(url);
  });

  // No connection, or the site is down: say so, with a way to try again,
  // rather than leaving an empty window.
  window.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* ERR_ABORTED: a redirect, not a failure */) return;
    const retry = isAppUrl(url) ? url : new URL(START_PATH, APP_URL).toString();
    void window.loadFile(OFFLINE_PAGE, {
      query: { retry, reason: description },
    });
  });

  void window.loadURL(new URL(path, APP_URL).toString());
  return window;
}

/**
 * The right-click menu. Electron has none of its own, so there was no way to
 * copy, paste or take a spelling suggestion with the mouse. Pages that draw
 * their own menu, like the file list, still do.
 */
function showContextMenu(window, { editFlags, isEditable, selectionText, ...params }) {
  const contents = window.webContents;
  const items = [];

  if (params.misspelledWord) {
    for (const word of params.dictionarySuggestions.slice(0, 5)) {
      items.push({ label: word, click: () => contents.replaceMisspelling(word) });
    }
    items.push(
      {
        label: "Add to Dictionary",
        click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
      },
      { type: "separator" },
    );
  }
  if (/^https?:/.test(params.linkURL)) {
    items.push(
      { label: "Open Link in Browser", click: () => openExternally(params.linkURL) },
      { type: "separator" },
    );
  }
  if (isEditable) items.push({ role: "cut", enabled: editFlags.canCut });
  if (isEditable || selectionText.trim()) items.push({ role: "copy", enabled: editFlags.canCopy });
  if (isEditable) items.push({ role: "paste", enabled: editFlags.canPaste });
  if (items.length > 0) Menu.buildFromTemplate(items).popup({ window });
}

/**
 * macOS: offers to move the app out of Downloads or its disk image, once.
 *
 * Run from there, macOS starts a hidden read-only copy instead of the app
 * itself, and links back to it, updates and the Dock icon all stop working.
 */
async function moveToApplications() {
  if (process.platform !== "darwin" || !app.isPackaged || app.isInApplicationsFolder()) {
    return false;
  }
  const asked = join(app.getPath("userData"), "asked-to-move");
  if (existsSync(asked)) return false;

  const { response } = await dialog.showMessageBox({
    type: "question",
    buttons: ["Move to Applications", "Not Now"],
    defaultId: 0,
    cancelId: 1,
    message: "Move ForkLeaf to your Applications folder?",
    detail: "Signing in and updating work reliably from there.",
  });
  try {
    if (response === 0) return app.moveToApplicationsFolder();
    writeFileSync(asked, "");
  } catch {
    // It runs from where it is, as before.
  }
  return false;
}

// ── Signing in ───────────────────────────────────────────────────────────────

/** The address the browser uses to hand a finished sign-in back to the app. */
const SCHEME = "forkleaf";

/**
 * A sign-in waiting for the browser: its secret, and where to go afterwards.
 * Kept in memory only. Without it, a forkleaf:// link does nothing.
 */
let pendingSignIn = null;

function isSignInStart(url) {
  return isAppUrl(url) && new URL(url).pathname === "/api/auth/github";
}

/** Only where the system really will send forkleaf:// links here. */
function signsInThroughBrowser() {
  return (
    process.env.FORKLEAF_BROWSER_SIGN_IN === "1" ||
    (app.isPackaged && app.isDefaultProtocolClient(SCHEME))
  );
}

/**
 * Signs in through the user's own browser.
 *
 * An app window cannot use passkeys, and Google refuses to sign anybody in
 * inside one, so people who reach GitHub that way could not sign in at all.
 * Their browser can do both and is usually signed in to GitHub already.
 *
 * The app keeps a random secret and sends only its hash. What comes back in
 * the forkleaf:// link is useless without the secret, so another program that
 * sees the link gains nothing, and a link this app did not ask for is ignored.
 */
function startSignIn(url) {
  const verifier = randomBytes(32).toString("base64url");
  const start = new URL(url);
  pendingSignIn = { verifier, next: start.searchParams.get("next") };
  start.searchParams.set("desktop", createHash("sha256").update(verifier).digest("base64url"));
  openExternally(start.toString());
}

async function finishSignIn(link) {
  const waiting = pendingSignIn;
  const code = new URL(link).searchParams.get("code");
  const window = bringForward();
  if (!waiting || !code) return;
  pendingSignIn = null;

  try {
    // Through the window's own session, so the cookie lands where the page
    // will look for it.
    const response = await session.defaultSession.fetch(
      new URL("/api/auth/desktop", APP_URL).toString(),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, verifier: waiting.verifier }),
      },
    );
    if (!response.ok) throw new Error(`The server answered ${response.status}.`);

    const next = new URL(waiting.next || "/dashboard", APP_URL);
    await window.loadURL((isAppUrl(next) ? next : new URL("/dashboard", APP_URL)).toString());
  } catch (error) {
    void dialog.showMessageBox(window, {
      type: "warning",
      message: "Signing in did not finish",
      detail: `Please try again. ${error instanceof Error ? error.message : ""}`.trim(),
    });
  }
}

function isAppUrl(url) {
  try {
    return new URL(url).origin === APP_URL.origin;
  } catch {
    return false;
  }
}

/** The one file the window ever shows. Any other file on the disk is refused. */
function isOfflinePage(url) {
  return url.split(/[?#]/)[0] === pathToFileURL(OFFLINE_PAGE).href;
}

function isSignInUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && SIGN_IN_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

/** Only web and mail links leave the app: never file:, or a custom scheme. */
function openExternally(url) {
  try {
    const { protocol } = new URL(url);
    if (protocol === "https:" || protocol === "http:" || protocol === "mailto:") {
      void shell.openExternal(url);
    }
  } catch {
    // Not a URL: nothing to open.
  }
}

// ── Window size and position, kept between launches ──────────────────────────

const BOUNDS_FILE = () => join(app.getPath("userData"), "window.json");

function readBounds() {
  try {
    if (!existsSync(BOUNDS_FILE())) return null;
    const bounds = JSON.parse(readFileSync(BOUNDS_FILE(), "utf8"));
    // A position on a monitor that has since been unplugged would open the
    // window where nobody can see it. Keep the size and let the system place it.
    const { x, y, width, height } = bounds;
    const visible = screen.getAllDisplays().some(({ workArea: area }) => {
      const across = Math.min(x + width, area.x + area.width) - Math.max(x, area.x);
      const down = Math.min(y + height, area.y + area.height) - Math.max(y, area.y);
      return across >= 120 && down >= 80;
    });
    return visible ? bounds : { width, height, maximized: bounds.maximized };
  } catch {
    return null;
  }
}

function saveBounds(window) {
  try {
    const maximized = window.isMaximized();
    const { x, y, width, height } = window.getNormalBounds();
    writeFileSync(BOUNDS_FILE(), JSON.stringify({ x, y, width, height, maximized }));
  } catch {
    // Not worth interrupting a quit for.
  }
}

// ── Menu ─────────────────────────────────────────────────────────────────────

function buildMenu() {
  const isMac = process.platform === "darwin";
  const focused = () => BrowserWindow.getFocusedWindow();
  // On macOS the app outlives its last window, and the menu has to still work.
  const go = (path) => () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return void createWindow(path);
    bringForward();
    void window.loadURL(new URL(path, APP_URL).toString());
  };
  const newNote = () => {
    const [window] = BrowserWindow.getAllWindows();
    const url = window?.webContents.getURL() ?? "";
    // Already in the editor: ask it, rather than loading it all over again.
    if (isAppUrl(url) && new URL(url).pathname === START_PATH) {
      bringForward();
      void window.webContents
        .executeJavaScript('void window.dispatchEvent(new Event("forkleaf:new-note"))')
        .catch(() => {});
    } else {
      go("/editor?new=1")();
    }
  };

  return Menu.buildFromTemplate([
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "File",
      submenu: [
        { label: "New Note", accelerator: "CmdOrCtrl+N", click: newNote },
        { label: "Dashboard", click: go("/dashboard") },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        {
          label: "Back",
          accelerator: "CmdOrCtrl+[",
          click: () => focused()?.webContents.navigationHistory.goBack(),
        },
        {
          label: "Forward",
          accelerator: "CmdOrCtrl+]",
          click: () => focused()?.webContents.navigationHistory.goForward(),
        },
        { type: "separator" },
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        {
          label: "ForkLeaf Help",
          click: () => openExternally(new URL("/docs", APP_URL).toString()),
        },
        {
          label: "Report a Problem",
          click: () => openExternally(new URL("/support", APP_URL).toString()),
        },
        { type: "separator" },
        { label: "Check for Updates…", click: () => checkForUpdates({ manual: true }) },
      ],
    },
  ]);
}

// ── Updates ──────────────────────────────────────────────────────────────────

/**
 * New versions come from the repository's GitHub releases.
 *
 * Only in a packaged build (a development run has no release to compare
 * against), and loaded lazily so a missing or broken updater can never stop
 * the app from opening.
 */
async function checkForUpdates({ manual = false } = {}) {
  if (!app.isPackaged) {
    if (manual) {
      void dialog.showMessageBox({
        message: "Updates are checked in the installed app, not in development.",
      });
    }
    return;
  }
  try {
    const { default: updater } = await import("electron-updater");
    const { autoUpdater } = updater;
    const installsItself = await canInstallUpdates();
    autoUpdater.autoDownload = installsItself;
    autoUpdater.autoInstallOnAppQuit = installsItself;
    // Checking again from the menu must not ask twice.
    autoUpdater.removeAllListeners("update-downloaded");
    autoUpdater.once("update-downloaded", async (info) => {
      const { response } = await dialog.showMessageBox({
        type: "info",
        buttons: ["Restart now", "Later"],
        defaultId: 0,
        cancelId: 1,
        message: `ForkLeaf ${info.version} is ready`,
        detail: "Restart to finish updating. Your notes are saved, so nothing is lost.",
      });
      if (response === 0) autoUpdater.quitAndInstall();
    });

    const result = await autoUpdater.checkForUpdates();
    if (result?.isUpdateAvailable && !installsItself) {
      const { response } = await dialog.showMessageBox({
        type: "info",
        buttons: ["Download", "Later"],
        defaultId: 0,
        cancelId: 1,
        message: `ForkLeaf ${result.updateInfo.version} is available`,
        detail: "Download it, then drag it into Applications to replace this version.",
      });
      if (response === 0) {
        openExternally(new URL(`/download/mac-${process.arch}`, APP_URL).toString());
      }
    } else if (manual && !result?.isUpdateAvailable) {
      void dialog.showMessageBox({
        message: `You have the latest ForkLeaf (${app.getVersion()}).`,
      });
    }
  } catch (error) {
    if (manual) {
      void dialog.showMessageBox({
        type: "warning",
        message: "Could not check for updates",
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/**
 * Whether this copy can replace itself.
 *
 * macOS installs an update only over an app signed with an Apple Developer ID.
 * Without one the update downloaded, promised a restart, and failed, so those
 * copies are offered the download instead.
 */
function canInstallUpdates() {
  if (process.platform !== "darwin") return Promise.resolve(true);
  return new Promise((resolve) => {
    execFile(
      "/usr/bin/codesign",
      ["-dv", "--verbose=2", app.getPath("exe")],
      (error, _stdout, stderr) => resolve(!error && /Authority=Developer ID/.test(stderr)),
    );
  });
}
