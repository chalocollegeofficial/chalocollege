const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("workspaceConnection", {
  connect: (value) => ipcRenderer.invoke("workspace:connect", value),
  retry: () => ipcRenderer.invoke("workspace:retry"),
});
