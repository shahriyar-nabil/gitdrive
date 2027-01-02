// The only bridge the update window has: it receives what to show and sends back which button was used.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("updater", {
  onState: (show) => {
    ipcRenderer.on("update:state", (_, state) => show(state));
    ipcRenderer.send("update:action", "ready");
  },
  act: (action) => ipcRenderer.send("update:action", action),
});
