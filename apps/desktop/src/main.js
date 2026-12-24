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
import { app, BrowserWindow, Menu, dialog, nativeTheme, session, shell } from "electron";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_URL = new URL(process.env.FORKLEAF_URL || "https://www.forkleaf.in");
const START_PATH = "/editor";
const OFFLINE_PAGE = join(HERE, "offline.html");

/**
 * Hosts allowed to load inside the window, besides ForkLeaf itself.
 *
 * Signing in goes ForkLeaf → github.com → back to ForkLeaf, and the session
 * cookie it ends with has to land in *this* window's storage, so GitHub's
 * sign-in and authorisation pages stay in the app. Every other link opens in
 * the user's browser, where they expect a web page to be.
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
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  app.whenReady().then(() => {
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

function createWindow() {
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
    icon: join(HERE, "..", "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  if (bounds?.maximized) window.maximize();
  window.once("ready-to-show", () => window.show());
  window.on("close", () => saveBounds(window));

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

  void window.loadURL(new URL(START_PATH, APP_URL).toString());
  return window;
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
    return JSON.parse(readFileSync(BOUNDS_FILE(), "utf8"));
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
  const go = (path) => () => void focused()?.loadURL(new URL(path, APP_URL).toString());

  return Menu.buildFromTemplate([
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "File",
      submenu: [
        { label: "New Note", accelerator: "CmdOrCtrl+N", click: go("/editor?new=1") },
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
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.once("update-downloaded", async (info) => {
      const { response } = await dialog.showMessageBox({
        type: "info",
        buttons: ["Restart now", "Later"],
        defaultId: 0,
        message: `ForkLeaf ${info.version} is ready`,
        detail: "Restart to finish updating. Your notes are saved, so nothing is lost.",
      });
      if (response === 0) autoUpdater.quitAndInstall();
    });
    const result = await autoUpdater.checkForUpdates();
    if (manual && !result?.isUpdateAvailable) {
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
