const {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  session,
  Menu,
} = require("electron");
const fs = require("node:fs");
const path = require("node:path");

let window;
let serverUrl = "";
const productionUrl = "https://aaocollege.com";
const smokeTesting = !app.isPackaged && process.env.AAO_UI_SMOKE === "true";
if (smokeTesting && process.env.AAO_SMOKE_PROFILE)
  app.setPath("userData", process.env.AAO_SMOKE_PROFILE);
const configFile = () => path.join(app.getPath("userData"), "workspace.json");
function validateUrl(value) {
  const url = new URL(String(value));
  const local =
    !app.isPackaged && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    (url.protocol !== "https:" && !(local && url.protocol === "http:"))
  )
    throw new Error("Enter a secure HTTPS website address.");
  return url.origin;
}
function isLocalPage(event) {
  return (
    event.sender === window.webContents &&
    event.senderFrame?.url.startsWith("file://")
  );
}
async function openWorkspace() {
  if (!serverUrl) return window.loadFile(path.join(__dirname, "setup.html"));
  try {
    await window.loadURL(`${serverUrl}/login`);
  } catch {
    await window.loadFile(path.join(__dirname, "offline.html"));
  }
}
async function navigateSite(pathname) {
  try {
    await window.loadURL(`${serverUrl}${pathname}`);
  } catch {
    await window.loadFile(path.join(__dirname, "offline.html"));
  }
}
function createWindow() {
  window = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: "#f7f9f6",
    icon: path.join(__dirname, "app-icon.png"),
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  window.once("ready-to-show", () => {
    if (!smokeTesting) {
      window.maximize();
      window.show();
    }
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: "Website", click: () => void navigateSite("") },
      { label: "Team workspace", click: () => void navigateSite("/dashboard") },
      {
        label: "View",
        submenu: [
          { role: "reload" },
          { role: "togglefullscreen" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { role: "resetZoom" },
        ],
      },
      {
        label: "Account",
        submenu: [
          { label: "Sign in", click: () => void navigateSite("/login") },
          { type: "separator" },
          { role: "quit" },
        ],
      },
    ]),
  );
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!serverUrl || new URL(url).origin !== new URL(serverUrl).origin) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });
  void openWorkspace();
}
app.whenReady().then(() => {
  let savedUrl = "";
  try {
    savedUrl = JSON.parse(fs.readFileSync(configFile(), "utf8")).url || "";
  } catch {
    /* A new installation connects to the production platform. */
  }
  try {
    serverUrl = validateUrl(
      process.env.APP_SERVER_URL || savedUrl || productionUrl,
    );
    if (
      [
        "https://aaocollege-web.onrender.com",
        "https://srv1896625.hstgr.cloud",
      ].includes(serverUrl)
    )
      serverUrl = productionUrl;
  } catch {
    serverUrl = productionUrl;
  }
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, _permission, callback) => callback(false),
  );
  ipcMain.handle("workspace:connect", async (event, value) => {
    if (!isLocalPage(event)) throw new Error("Action unavailable");
    serverUrl = validateUrl(value);
    fs.writeFileSync(configFile(), JSON.stringify({ url: serverUrl }), {
      mode: 0o600,
    });
    await openWorkspace();
    return true;
  });
  ipcMain.handle("workspace:retry", async (event) => {
    if (isLocalPage(event)) await openWorkspace();
  });
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
