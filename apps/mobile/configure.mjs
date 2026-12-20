import { writeFileSync, readFileSync, existsSync } from "node:fs";
let configured = process.env.APP_SERVER_URL || "";
if (!configured && existsSync("../../.env"))
  configured =
    readFileSync("../../.env", "utf8")
      .match(/^APP_SERVER_URL=(.+)$/m)?.[1]
      ?.trim() || "";
const url = new URL(configured || "https://aaocollege.com");
const development = process.env.NATIVE_DEVELOPMENT === "true";
if (url.protocol !== "https:" && !(development && url.protocol === "http:"))
  throw new Error(
    "APP_SERVER_URL must use HTTPS. Set NATIVE_DEVELOPMENT=true only for local debug builds.",
  );
if (url.username || url.password)
  throw new Error("Credentials must not be included in the app URL.");
const origin = url.origin;
const launchUrl = `${origin}/login`;
writeFileSync(
  "capacitor.config.json",
  JSON.stringify(
    {
      appId: "com.aaocollege.platform",
      appName: "Aao College",
      webDir: "www",
      server: {
        url: launchUrl,
        cleartext: development && url.protocol === "http:",
        errorPath: "index.html",
        allowNavigation: [url.hostname],
      },
      android: {
        allowMixedContent: false,
        captureInput: true,
        webContentsDebuggingEnabled: development,
      },
      backgroundColor: "#f7f9f6",
    },
    null,
    2,
  ),
);
writeFileSync(
  "www/connect.js",
  `document.getElementById('retry').addEventListener('click',()=>{window.location.href=${JSON.stringify(launchUrl)}});`,
);
console.log(`Android website and CRM host: ${origin}`);
