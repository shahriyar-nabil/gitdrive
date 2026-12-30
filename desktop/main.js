// The Windows app: runs the gitdrive server on this computer only and shows it in a window.
const { app, BrowserWindow, Menu, dialog, shell, utilityProcess } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("node:path");

// Fixed, so the login cookie and theme choice survive restarts.
const PORT = 38457;
const URL_ = `http://127.0.0.1:${PORT}`;
const serverDir = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "server");
if (process.env.GITDRIVE_USER_DATA) app.setPath("userData", process.env.GITDRIVE_USER_DATA);

let window, server;
let asked = false;

function startServer() {
  server = utilityProcess.fork(path.join(serverDir, "server.js"), [], {
    cwd: serverDir,
    // Data lives outside the program folder, so updates keep it. The app has its own update check.
    env: { ...process.env, NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: String(PORT), DATA_DIR: path.join(app.getPath("userData"), "data"), UPDATE_CHECK: "off" },
    stdio: "pipe",
  });
  return new Promise((resolve, reject) => {
    // Waiting for our own server's message, not just any answer on the port.
    server.stdout.on("data", (text) => String(text).includes("Ready") && resolve());
    server.stderr.on("data", (text) => console.error(String(text)));
    server.on("exit", (code) => reject(new Error(`The server stopped (code ${code}). Is port ${PORT} in use?`)));
  });
}

function openWindow() {
  window = new BrowserWindow({ width: 1200, height: 800, autoHideMenuBar: true });
  // Links to GitHub open in the normal browser; previews stay in the app.
  const external = (url) => !url.startsWith(URL_ + "/") && url.startsWith("https://");
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (external(url)) shell.openExternal(url);
    return { action: url.startsWith(URL_ + "/") ? "allow" : "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith(URL_ + "/")) return;
    event.preventDefault();
    if (external(url)) shell.openExternal(url);
  });
  window.webContents.on("will-prevent-unload", (event) => {
    const leave = dialog.showMessageBoxSync(window, { type: "warning", message: "Files are still uploading.", buttons: ["Stay", "Leave anyway"], defaultId: 0, cancelId: 0 });
    if (leave === 1) event.preventDefault();
  });
  window.loadURL(URL_);
}

const ask = (message, yes) =>
  dialog.showMessageBox(window, { type: "info", message, buttons: [yes, "Later"], defaultId: 0, cancelId: 1 }).then((r) => r.response === 0);

const checkForUpdates = () => autoUpdater.checkForUpdates().catch((error) => console.error("update check:", error.message));

function watchForUpdates() {
  if (process.env.GITDRIVE_FEED_URL) {
    // For testing updates against a local folder.
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.setFeedURL({ provider: "generic", url: process.env.GITDRIVE_FEED_URL });
  } else if (!app.isPackaged) return;
  autoUpdater.autoDownload = false;
  autoUpdater.on("update-available", async ({ version }) => {
    console.log("update available:", version);
    if (asked) return;
    asked = true;
    if (await ask(`A new version of gitdrive (${version}) is available.`, "Update now")) {
      autoUpdater.downloadUpdate().catch((error) => dialog.showErrorBox("Update failed", error.message));
    }
  });
  autoUpdater.on("download-progress", ({ percent }) => window.setProgressBar(percent / 100));
  autoUpdater.on("update-downloaded", async () => {
    window.setProgressBar(-1);
    if (await ask("The update is ready. gitdrive will restart to install it.", "Restart now")) autoUpdater.quitAndInstall();
  });
  checkForUpdates();
  setInterval(checkForUpdates, 6 * 60 * 60 * 1000);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => window?.restore() ?? window?.focus());
  app.on("window-all-closed", () => app.quit());
  app.on("quit", () => server?.kill());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { label: "gitdrive", submenu: [{ label: "Check for updates", click: () => { asked = false; checkForUpdates(); } }, { role: "quit" }] },
        { role: "editMenu" },
        { role: "viewMenu" },
      ]),
    );
    try {
      await startServer();
    } catch (error) {
      dialog.showErrorBox("gitdrive could not start", error.message);
      return app.quit();
    }
    openWindow();
    console.log("window opened");
    watchForUpdates();
  });
}
