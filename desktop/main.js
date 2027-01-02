// The Windows app: runs the gitdrive server on this computer only and shows it in a window.
const { app, BrowserWindow, Menu, Notification, dialog, nativeTheme, screen, session, shell, utilityProcess } = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

// Kept the same between starts where possible, so the theme and layout choices survive restarts.
const PORT = 38457;
const serverDir = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "server");
if (process.env.GITDRIVE_USER_DATA) app.setPath("userData", process.env.GITDRIVE_USER_DATA);
const userData = app.getPath("userData");
const dataDir = path.join(userData, "data");
const logFile = path.join(userData, "gitdrive.log");
const stateFile = path.join(userData, "window.json");

let window, server, origin;
let lastPort = PORT;
let quitting = false;
let restarts = [];

// A packaged app has no console, so problems go to a file that the menu can open.
function log(...parts) {
  const line = `${new Date().toISOString()} ${parts.join(" ").trim()}\n`;
  process.stdout.write(line);
  try {
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > 1024 * 1024) fs.renameSync(logFile, `${logFile}.old`);
    fs.appendFileSync(logFile, line);
  } catch {}
}

/** The usual port, or any free one if another program already has it. */
const freePort = (preferred) =>
  new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(preferred ? freePort(0) : PORT));
    probe.listen(preferred, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

async function startServer() {
  const port = (lastPort = await freePort(lastPort)); // the same one after a restart, so open pages keep working
  origin = `http://127.0.0.1:${port}`;
  const child = utilityProcess.fork(path.join(serverDir, "server.js"), [], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      // Data lives outside the program folder, so updates keep it. The app has its own update check.
      DATA_DIR: dataDir,
      UPDATE_CHECK: "off",
      // Node keeps the compiled server between starts, so later starts are quicker.
      NODE_COMPILE_CACHE: path.join(userData, "compile-cache"),
    },
    stdio: "pipe",
  });
  server = child;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("The server did not start within a minute.")), 60_000);
    // Waiting for our own server's message, not just any answer on the port.
    child.stdout.on("data", (text) => {
      log("server:", text);
      if (String(text).includes("Ready")) resolve(clearTimeout(timer));
    });
    child.stderr.on("data", (text) => log("server error:", text));
    child.once("exit", (code) => {
      clearTimeout(timer);
      log("server stopped, code", code);
      reject(new Error(`The server stopped (code ${code}).`));
    });
  });
  // If it dies later, start it again instead of leaving a dead window.
  child.once("exit", () => {
    if (quitting || server !== child) return;
    restarts = [...restarts.filter((at) => Date.now() - at < 60_000), Date.now()];
    if (restarts.length > 3) return fail("gitdrive keeps stopping", "The server stopped several times.");
    startServer().then(() => window.loadURL(`${origin}/dashboard`), (error) => fail("gitdrive could not restart", error.message));
  });
}

function fail(title, message) {
  log(title, message);
  const button = dialog.showMessageBoxSync({ type: "error", message: title, detail: `${message}\n\nDetails are in the log file.`, buttons: ["Close", "Open log file"], defaultId: 0, cancelId: 0 });
  if (button === 1) shell.showItemInFolder(logFile);
  app.quit();
}

/** Web and mail links open in the usual programs. Nothing else leaves the app. */
function openOutside(url) {
  if (url.startsWith("https://") || url.startsWith("mailto:")) shell.openExternal(url);
}
const isOwn = (url) => url.startsWith(`${origin}/`);

// Applies to the main window and to preview windows alike.
app.on("web-contents-created", (_, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (isOwn(url)) return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, width: 1000, height: 800 } };
    openOutside(url);
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    if (isOwn(url)) return;
    event.preventDefault();
    openOutside(url);
  });
  // Electron has no right-click menu of its own, which makes pasting a token awkward.
  contents.on("context-menu", (_, { isEditable, selectionText, linkURL, editFlags }) => {
    const items = [];
    if (linkURL && !isOwn(linkURL)) items.push({ label: "Open link in browser", click: () => openOutside(linkURL) });
    if (isEditable) items.push({ role: "cut", enabled: editFlags.canCut }, { role: "copy", enabled: editFlags.canCopy }, { role: "paste", enabled: editFlags.canPaste }, { type: "separator" }, { role: "selectAll" });
    else if (selectionText.trim()) items.push({ role: "copy" });
    if (items.length) Menu.buildFromTemplate(items).popup();
  });
  contents.on("will-prevent-unload", (event) => {
    const owner = BrowserWindow.fromWebContents(contents);
    const leave = dialog.showMessageBoxSync(owner, { type: "warning", message: "Files are still uploading.", buttons: ["Stay", "Leave anyway"], defaultId: 0, cancelId: 0 });
    if (leave === 1) event.preventDefault();
  });
  contents.on("render-process-gone", (_, { reason }) => {
    log("window process gone:", reason);
    if (reason !== "clean-exit") setTimeout(() => !contents.isDestroyed() && contents.reload(), 500);
  });
});

/** The size and place the window had last time, if that spot is still on a screen. */
function savedBounds() {
  try {
    const { bounds, maximized } = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    const { workArea } = screen.getDisplayMatching(bounds);
    const visible = bounds.x < workArea.x + workArea.width - 100 && bounds.x + bounds.width > workArea.x + 100 && bounds.y >= workArea.y - 10 && bounds.y < workArea.y + workArea.height - 100;
    return { bounds: visible ? bounds : { width: bounds.width, height: bounds.height }, maximized };
  } catch {
    return { bounds: { width: 1200, height: 800 }, maximized: false };
  }
}

// Shown at once, so a click on the icon is answered while the server starts.
const LOADING = `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><title>gitdrive</title>
<style>body{margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;font:600 20px "Segoe UI",sans-serif;background:#fff;color:#171918}
i{width:28px;height:28px;border-radius:50%;border:3px solid #8884;border-top-color:#f07843;animation:s .8s linear infinite}
@keyframes s{to{transform:rotate(1turn)}}@media(prefers-color-scheme:dark){body{background:#0a0a0a;color:#fafafa}}</style>
<i></i>Starting gitdrive…`)}`;

function openWindow() {
  const { bounds, maximized } = savedBounds();
  window = new BrowserWindow({ ...bounds, minWidth: 380, minHeight: 500, show: false, autoHideMenuBar: true, backgroundColor: nativeTheme.shouldUseDarkColors ? "#0a0a0a" : "#ffffff" });
  if (maximized) window.maximize();
  window.once("ready-to-show", () => window.show());
  window.on("close", () => {
    try {
      fs.writeFileSync(stateFile, JSON.stringify({ bounds: window.getNormalBounds(), maximized: window.isMaximized() }));
    } catch {}
  });
  // Closing the main window closes the app, even with preview windows still open.
  window.on("closed", () => app.quit());
  // The back and forward buttons on a mouse.
  window.on("app-command", (_, command) => {
    const history = window.webContents.navigationHistory;
    if (command === "browser-backward" && history.canGoBack()) history.goBack();
    if (command === "browser-forward" && history.canGoForward()) history.goForward();
  });
  return window.loadURL(LOADING);
}

function watchDownloads() {
  // The app asks where to save. This adds progress on the taskbar and a notice when it is done.
  session.defaultSession.on("will-download", (_, item) => {
    log("download started:", item.getFilename());
    item.on("updated", () => item.getTotalBytes() && window.setProgressBar(item.getReceivedBytes() / item.getTotalBytes()));
    item.once("done", (_, state) => {
      window.setProgressBar(-1);
      log("download", state);
      if (state === "cancelled") return;
      const done = state === "completed";
      const notice = new Notification({ title: done ? "Download complete" : "Download failed", body: item.getFilename() });
      if (done) notice.on("click", () => shell.showItemInFolder(item.getSavePath()));
      notice.show();
    });
  });
}

const ask = (message, yes) =>
  dialog.showMessageBox(window, { type: "info", message, buttons: [yes, "Later"], defaultId: 0, cancelId: 1 }).then((r) => r.response === 0);
const tell = (type, message, detail) => dialog.showMessageBox(window, { type, message, detail });

// "manual" means the person asked from the menu, so every outcome gets an answer.
let manual = false;
let offered = false;
let downloading = false;

function checkForUpdates(asked = false) {
  if (asked) {
    manual = true;
    offered = false;
  }
  if (downloading) return asked && tell("info", "The update is still downloading.");
  autoUpdater.checkForUpdates().catch((error) => {
    log("update check:", error.message);
    if (manual) tell("error", "Could not check for updates.", "Check your internet connection and try again.");
    manual = false;
  });
}

function watchForUpdates() {
  if (process.env.GITDRIVE_FEED_URL) {
    // For testing updates against a local folder.
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.setFeedURL({ provider: "generic", url: process.env.GITDRIVE_FEED_URL });
  } else if (!app.isPackaged) return;
  autoUpdater.autoDownload = false;
  autoUpdater.logger = { info: (m) => log("updater:", m), warn: (m) => log("updater:", m), error: (m) => log("updater error:", m), debug: () => {} };
  autoUpdater.on("update-not-available", () => {
    if (manual) tell("info", "You have the latest version.", `gitdrive ${app.getVersion()}`);
    manual = false;
  });
  autoUpdater.on("update-available", async ({ version }) => {
    manual = false;
    if (offered) return;
    offered = true;
    if (!(await ask(`A new version of gitdrive (${version}) is available.`, "Update now"))) return;
    downloading = true;
    autoUpdater.downloadUpdate().catch((error) => {
      downloading = offered = false;
      window.setProgressBar(-1);
      log("update download:", error.message);
      tell("error", "The update could not be downloaded.", "Try again from the gitdrive menu.");
    });
  });
  autoUpdater.on("download-progress", ({ percent }) => window.setProgressBar(percent / 100));
  autoUpdater.on("update-downloaded", async () => {
    downloading = false;
    window.setProgressBar(-1);
    // "Later" installs it when the app is next closed.
    if (!(await ask("The update is ready. gitdrive will restart to install it.", "Restart now"))) return;
    // The installer cannot replace files that the server still holds open.
    quitting = true;
    server?.kill();
    autoUpdater.quitAndInstall();
  });
  checkForUpdates();
  setInterval(() => checkForUpdates(), 6 * 60 * 60 * 1000);
}

function buildMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "gitdrive",
        submenu: [
          { label: "Check for updates", click: () => (app.isPackaged || process.env.GITDRIVE_FEED_URL ? checkForUpdates(true) : tell("info", "Updates work in the installed app.")) },
          { label: "Open data folder (for backup)", click: () => shell.openPath(dataDir) },
          { label: "Open log file", click: () => shell.showItemInFolder(logFile) },
          { label: "About gitdrive", click: () => tell("info", `gitdrive ${app.getVersion()}`, "Your documents, stored in your own GitHub.") },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { role: "editMenu" },
      { role: "viewMenu" },
    ]),
  );
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAppUserModelId("io.github.shahriyar-nabil.gitdrive");
  app.on("second-instance", () => {
    if (!window || window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => (quitting = true));
  app.on("quit", () => server?.kill());
  app.whenReady().then(async () => {
    log("starting gitdrive", app.getVersion());
    // The app needs no camera, location or other permissions. Copying text is allowed.
    session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(permission === "clipboard-sanitized-write"));
    buildMenu();
    watchDownloads();
    const loading = openWindow();
    try {
      await Promise.all([startServer(), loading]);
      await window.loadURL(origin);
      window.webContents.navigationHistory.clear(); // so "back" never returns to the loading screen
    } catch (error) {
      if (!quitting) fail("gitdrive could not start", error.message);
      return;
    }
    log("window opened");
    watchForUpdates();
  });
}
