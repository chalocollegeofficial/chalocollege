import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
function run(command, args, cwd = process.cwd()) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32" && command.endsWith(".bat"),
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Build step failed (${result.status})`);
}
run(process.execPath, ["configure.mjs"]);
const release = process.env.NATIVE_BUILD_TYPE === "release";
if (
  release &&
  [
    "AAO_ANDROID_KEYSTORE",
    "AAO_ANDROID_STORE_PASSWORD",
    "AAO_ANDROID_KEY_ALIAS",
    "AAO_ANDROID_KEY_PASSWORD",
  ].some((name) => !process.env[name])
)
  throw new Error(
    "Release signing requires the owner's private keystore configuration.",
  );
const cli = path.resolve("../../node_modules/@capacitor/cli/bin/capacitor");
if (!existsSync("android")) run(process.execPath, [cli, "add", "android"]);
run(process.execPath, [cli, "sync", "android"]);
if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT)
  throw new Error(
    "Android SDK is required. Set ANDROID_HOME (see docs/native-apps.md). The native project is ready in apps/mobile/android.",
  );
const java = process.env.JAVA_HOME
  ? path.join(
      process.env.JAVA_HOME,
      "bin",
      process.platform === "win32" ? "java.exe" : "java",
    )
  : "java";
const propertiesFile = "android/gradle/wrapper/gradle-wrapper.properties";
const originalProperties = readFileSync(propertiesFile, "utf8");
try {
  if (process.env.GRADLE_DISTRIBUTION_ZIP)
    writeFileSync(
      propertiesFile,
      originalProperties.replace(
        /^distributionUrl=.*$/m,
        `distributionUrl=${pathToFileURL(path.resolve(process.env.GRADLE_DISTRIBUTION_ZIP)).href}`,
      ),
    );
  run(
    java,
    [
      "-classpath",
      path.resolve("android/gradle/wrapper/gradle-wrapper.jar"),
      "org.gradle.wrapper.GradleWrapperMain",
      release ? "assembleRelease" : "assembleDebug",
      "--no-daemon",
    ],
    path.resolve("android"),
  );
} finally {
  writeFileSync(propertiesFile, originalProperties);
}
mkdirSync("../../artifacts/android", { recursive: true });
copyFileSync(
  release
    ? "android/app/build/outputs/apk/release/app-release.apk"
    : "android/app/build/outputs/apk/debug/app-debug.apk",
  release
    ? "../../artifacts/android/AaoCollege-1.1.0.apk"
    : "../../artifacts/android/aao-college-debug.apk",
);
console.log(
  release
    ? "Created signed release APK: artifacts/android/AaoCollege-1.1.0.apk"
    : "Created artifacts/android/aao-college-debug.apk (development build).",
);
