// The Windows app: runs the gitdrive server on this computer only and shows it in a window.
const { app, BrowserWindow, Menu, Notification, dialog, ipcMain, nativeTheme, screen, session, shell, utilityProcess } = require("electron");
const { autoUpdater } = require("electron-updater");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { notesFor } = require("./notes");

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
      // Shows the "Check for updates" button in the page.
      GITDRIVE_DESKTOP: "1",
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
    // The page's "Check for updates" link is answered here instead of loading a page.
    if (isOwn(url) && new URL(url).pathname === "/desktop/update") {
      event.preventDefault();
      return checkForUpdates(true);
    }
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

const tell = (message, detail) => dialog.showMessageBox(window, { type: "info", message, detail });

// The update window. "state" is what it shows now.
let updateWindow;
let state = { view: "checking" };
let manual = false; // asked for by the person, so every outcome gets an answer
let offered = ""; // the version already announced, so it is not announced again every hour
let downloading = false;
let downloaded = false;
let checkedAt = 0;
const testFeed = process.env.GITDRIVE_FEED_URL; // for testing updates against a local folder
const versionFile = path.join(userData, "version.txt");

function show(next, open = false) {
  state = { version: state.version, notes: [], current: app.getVersion(), ...next };
  if (updateWindow && !updateWindow.isDestroyed()) {
    updateWindow.webContents.send("update:state", state);
    if (open) updateWindow.focus();
    return;
  }
  if (!open) return;
  updateWindow = new BrowserWindow({
    parent: window,
    width: 480,
    height: 520,
    resizable: false,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0f0f0f" : "#ffffff",
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  });
  updateWindow.removeMenu();
  updateWindow.loadFile(path.join(__dirname, "update.html"));
}

const bundledChangelog = () => {
  try {
    return fs.readFileSync(app.isPackaged ? path.join(process.resourcesPath, "CHANGELOG.md") : path.join(__dirname, "..", "CHANGELOG.md"), "utf8");
  } catch {
    return "";
  }
};

// The notes of a version that is not installed yet come from its tag on GitHub.
async function fetchNotes(version) {
  const url = testFeed ? `${testFeed}/CHANGELOG.md` : `https://raw.githubusercontent.com/shahriyar-nabil/gitdrive/v${version}/CHANGELOG.md`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return res.ok ? notesFor(await res.text(), version) : [];
  } catch {
    return [];
  }
}

/** After an update, says what changed. A first install has nothing to announce. */
function welcome(hadData) {
  let seen = "";
  try {
    seen = fs.readFileSync(versionFile, "utf8");
  } catch {}
  const version = app.getVersion();
  if (seen === version) return;
  try {
    fs.writeFileSync(versionFile, version);
  } catch {}
  if (seen || hadData) show({ view: "welcome", notes: notesFor(bundledChangelog(), version) }, true);
}

const updatesWork = () => app.isPackaged || testFeed;

function checkForUpdates(asked = false) {
  if (asked) {
    manual = true;
    // A download in progress or finished is what there is to show.
    if (downloading || downloaded) return show(state, true);
    show({ view: "checking" }, true);
    if (!updatesWork()) return show({ view: "error", message: "Updates work in the installed app." });
  }
  if (downloading || downloaded || !updatesWork()) return;
  checkedAt = Date.now();
  autoUpdater.checkForUpdates().catch((error) => {
    log("update check:", error.message);
    if (manual) show({ view: "error", message: "Could not check for updates. Check your internet connection." });
    manual = false;
  });
}

// Quitting in the middle of an upload would lose files, so wait for the page to finish.
async function install() {
  const version = state.version;
  const busy = () => window.webContents.executeJavaScript("!!document.body.dataset.uploading").catch(() => false);
  if (await busy()) {
    show({ view: "waiting", version }, true);
    while (await busy()) await new Promise((done) => setTimeout(done, 2000));
  }
  show({ view: "installing", version }, true);
  await new Promise((done) => setTimeout(done, 2500)); // long enough to read what happens next
  if (testFeed) return log("test feed: would install", version);
  // The installer cannot replace files that the server still holds open.
  quitting = true;
  server?.kill();
  autoUpdater.quitAndInstall();
}

function download() {
  if (downloading || downloaded) return;
  downloading = true;
  show({ view: "downloading", version: state.version, percent: 0 });
  autoUpdater.downloadUpdate().catch((error) => {
    downloading = false;
    offered = "";
    window.setProgressBar(-1);
    log("update download:", error.message);
    show({ view: "error", message: "The update could not be downloaded. Check your internet connection and try again." }, true);
  });
}

function watchForUpdates() {
  ipcMain.on("update:action", (event, action) => {
    if (!updateWindow || event.sender !== updateWindow.webContents) return;
    if (action === "ready") event.sender.send("update:state", state);
    if (action === "close") updateWindow.close();
    if (action === "check") checkForUpdates(true);
    if (action === "download") download();
    if (action === "install") install();
  });
  if (!updatesWork()) return;
  if (testFeed) {
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.setFeedURL({ provider: "generic", url: testFeed });
    autoUpdater.autoInstallOnAppQuit = false;
  }
  autoUpdater.autoDownload = false;
  autoUpdater.logger = { info: (m) => log("updater:", m), warn: (m) => log("updater:", m), error: (m) => log("updater error:", m), debug: () => {} };
  autoUpdater.on("update-not-available", () => {
    if (manual) show({ view: "latest" });
    manual = false;
  });
  autoUpdater.on("update-available", async ({ version }) => {
    const asked = manual;
    manual = false;
    if (!asked && offered === version) return;
    offered = version;
    show({ view: "available", version, notes: await fetchNotes(version) }, true);
  });
  autoUpdater.on("download-progress", ({ percent, transferred, total, bytesPerSecond }) => {
    window.setProgressBar(percent / 100);
    show({ view: "downloading", version: state.version, percent, transferred, total, speed: bytesPerSecond });
  });
  autoUpdater.on("update-downloaded", ({ version }) => {
    downloading = false;
    downloaded = true;
    window.setProgressBar(-1);
    // If the window was hidden, ask before restarting. Otherwise carry straight on.
    if (updateWindow && !updateWindow.isDestroyed()) return install();
    show({ view: "ready", version }, true);
  });
  // While the app stays open: every hour, and when it is brought back after a while.
  setInterval(() => checkForUpdates(), 60 * 60 * 1000);
  app.on("browser-window-focus", () => Date.now() - checkedAt > 30 * 60 * 1000 && checkForUpdates());
  checkForUpdates();
}

function buildMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "gitdrive",
        submenu: [
          { label: "Check for updates", click: () => checkForUpdates(true) },
          { label: "What's new", click: () => show({ view: "welcome", notes: notesFor(bundledChangelog(), app.getVersion()) }, true) },
          { label: "Open data folder (for backup)", click: () => shell.openPath(dataDir) },
          { label: "Open log file", click: () => shell.showItemInFolder(logFile) },
          { label: "About gitdrive", click: () => tell(`gitdrive ${app.getVersion()}`, "Your documents, stored in your own GitHub.") },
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
    const hadData = fs.existsSync(path.join(dataDir, "gitdrive.db"));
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
    welcome(hadData);
  });
}
