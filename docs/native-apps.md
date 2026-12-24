# Android and Windows applications

Both applications open the deployed Aao College website and CRM using the same role-based accounts. They are online clients, not separate offline databases or a bundled Python server. Deploy the new platform before pointing users to it; a domain still serving the old site will still show that old site in an app.

## Windows

```powershell
npm run build:windows
```

The NSIS installer and portable executable are written to `artifacts/windows/`. The application connects to `https://aaocollege.com/login` by default and starts maximized to the available screen. Its Website and Team workspace menus switch between public pages and the role-aware dashboard. Admin, developer, staff and SEO accounts use the same server-side permissions as the website. Previously saved Render/preview origins migrate to the canonical domain. The desktop app uses a sandboxed renderer with context isolation, Node integration disabled, and restricted native IPC. It has an offline/retry page.

Windows builds are **unsigned** unless the owner supplies a code-signing certificate. Keep certificates and signing passwords out of the repository. Installer generation does not publish the application.

## Android

Use Node 24, JDK 21, the Android SDK platform required by the native project, and the matching build tools. The generated project currently targets API 37 with the Android 37.0 SDK package.

The helper can download the official SDK command-line tools and SDK packages into a local ignored directory:

```powershell
.\.venv\Scripts\python.exe scripts/install_android_sdk.py --directory .local/android-sdk --api 37
$env:ANDROID_HOME = (Resolve-Path .local/android-sdk).Path
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
$env:APP_SERVER_URL = 'https://aaocollege.com'
npm run build:android
```

The installable debug package is written to `artifacts/android/aao-college-debug.apk`. It is a debug build, not a Play Store release. A release needs the organization's signing key, production URL, versioning, privacy disclosures, and provider/store review where applicable. The app's minimum Android API is defined in `apps/mobile/android/variables.gradle`.

For a signed release build, set `NATIVE_BUILD_TYPE=release` and provide `AAO_ANDROID_KEYSTORE`, `AAO_ANDROID_STORE_PASSWORD`, `AAO_ANDROID_KEY_ALIAS` and `AAO_ANDROID_KEY_PASSWORD` privately in the build environment. Use the owner's PKCS12 keystore. The release output is `artifacts/android/AaoCollege-1.1.0.apk`; version code 2, minimum Android 8.0 (API 26). Preserve the signing key for future updates. Neither keys nor passwords belong in Git, APK assets, public downloads or chat. Earlier debug builds use a different signing identity.

The Android client opens the production sign-in screen. Users can reach the website through its home link and return to their workspace through native back navigation. All five roles use one application and sign in with their account email and password; accounts and permissions remain on the server. Editorial, Digital Marketing, backlink and developer-promotion updates are delivered by the hosted website, so these changes do not require reinstalling the production app. Release WebView debugging, cleartext traffic, mixed content and application backup are disabled. Both platforms need an internet connection; no student database or embedded dashboard password is included in the binaries.

If Java cannot download the Gradle distribution on your network, use the helper's verified official download:

```powershell
.\.venv\Scripts\python.exe scripts/download_gradle.py
$env:GRADLE_DISTRIBUTION_ZIP = (Resolve-Path .local/gradle/gradle-9.8.2-bin.zip).Path
npm run build:android
```

This uses the official SHA-256 checksum and retains TLS verification. Maven/Google dependency repositories still need to be reachable by Java. The repository also contains a native-build GitHub Actions workflow for a clean build environment.

For emulator-only development, set `APP_SERVER_URL` to the development host, set `NATIVE_DEVELOPMENT=true`, and add that exact origin to `CSRF_TRUSTED_ORIGINS`. Use HTTPS for release builds. Do not put provider tokens, database passwords, or a production signing key in the native client.
