"""Install the official Android command-line SDK into a caller-chosen local folder."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

import httpx

parser = argparse.ArgumentParser()
parser.add_argument("--directory", type=Path, required=True)
parser.add_argument("--api", default="37")
args = parser.parse_args()
sdk_root = args.directory.resolve()
sdk_root.mkdir(parents=True, exist_ok=True)
manager = sdk_root / "cmdline-tools" / "latest" / "bin" / "sdkmanager.bat"
if not manager.exists():
    repository = ET.fromstring(httpx.get("https://dl.google.com/android/repository/repository2-3.xml", timeout=60).text)
    package = next(item for item in repository.findall("remotePackage") if item.get("path") == "cmdline-tools;latest")
    archive = next(item for item in package.findall("archives/archive") if item.findtext("host-os") == "windows").find("complete")
    url = "https://dl.google.com/android/repository/" + archive.findtext("url")
    checksum = archive.find("checksum")
    algorithm = checksum.get("type", "sha1")
    digest = hashlib.new(algorithm)
    with tempfile.TemporaryDirectory(prefix="aao-android-sdk-") as temp:
        downloads = sdk_root / ".downloads"
        downloads.mkdir(exist_ok=True)
        zip_path = downloads / "commandline-tools.zip"
        for attempt in range(6):
            offset = zip_path.stat().st_size if zip_path.exists() else 0
            try:
                with httpx.stream("GET", url, headers={"Range": f"bytes={offset}-"} if offset else {}, timeout=180, follow_redirects=True) as response:
                    if response.status_code == 416:
                        break
                    response.raise_for_status()
                    with zip_path.open("ab" if offset and response.status_code == 206 else "wb") as output:
                        for chunk in response.iter_bytes():
                            output.write(chunk)
                break
            except httpx.RequestError:
                print(f"SDK download interrupted; resuming (attempt {attempt+1}/6).", flush=True)
                if attempt == 5:
                    raise
        with zip_path.open("rb") as downloaded:
            for chunk in iter(lambda: downloaded.read(1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != checksum.text:
            raise RuntimeError("Official SDK archive checksum mismatch")
        target = sdk_root / "cmdline-tools" / "latest"
        target.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path) as archive_file:
            for item in archive_file.infolist():
                relative = Path(item.filename).relative_to("cmdline-tools")
                destination = (target / relative).resolve()
                if not destination.is_relative_to(target.resolve()):
                    raise RuntimeError("Unexpected archive path")
                if item.is_dir():
                    destination.mkdir(parents=True, exist_ok=True)
                else:
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    destination.write_bytes(archive_file.read(item))
    print("Official Android SDK command-line tools installed.", flush=True)
environment = {**os.environ, "ANDROID_HOME": str(sdk_root), "JAVA_HOME": os.environ.get("JAVA_HOME", r"C:\Program Files\Java\jdk-21")}
android_cli = sdk_root / "cmdline-tools" / "latest" / "bin" / "android.exe"
if android_cli.exists():
    for package in ("platform-tools", f"platforms/android-{args.api}.0", f"build-tools/{args.api}.0.0"):
        subprocess.run([str(android_cli), f"--sdk={sdk_root}", "--no-metrics", "sdk", "install", package], env=environment, check=True)
else:
    subprocess.run([str(manager), f"--sdk_root={sdk_root}", "--licenses"], input="y\n" * 100, text=True, env=environment, check=True, stdout=subprocess.DEVNULL)
    subprocess.run([str(manager), f"--sdk_root={sdk_root}", "platform-tools", f"platforms;android-{args.api}", f"build-tools;{args.api}.0.0"], env=environment, check=True)
if not any((sdk_root / "platforms").glob(f"android-{args.api}*/android.jar")):
    raise RuntimeError("Requested Android platform did not install successfully.")
print(f"Android SDK ready: {sdk_root}")
