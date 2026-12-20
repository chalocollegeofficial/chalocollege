"""Download a verified official Gradle distribution for restricted Java networking."""
import argparse
import hashlib
from pathlib import Path
import httpx

parser = argparse.ArgumentParser()
parser.add_argument("--version", default="9.8.2")
args = parser.parse_args()
filename = Path(".local/gradle") / f"gradle-{args.version}-bin.zip"
filename.parent.mkdir(parents=True, exist_ok=True)
url = f"https://downloads.gradle.org/distributions/gradle-{args.version}-bin.zip"
expected = httpx.get(url + ".sha256", follow_redirects=True, timeout=45).text.strip().split()[0]
if len(expected) != 64:
    raise RuntimeError("Invalid official checksum response")
for attempt in range(6):
    offset = filename.stat().st_size if filename.exists() else 0
    try:
        with httpx.stream("GET", url, headers={"Range": f"bytes={offset}-"} if offset else {}, timeout=180, follow_redirects=True) as response:
            if response.status_code == 416:
                break
            response.raise_for_status()
            with filename.open("ab" if offset and response.status_code == 206 else "wb") as output:
                for chunk in response.iter_bytes():
                    output.write(chunk)
        break
    except httpx.RequestError:
        print(f"Resuming Gradle download ({attempt+1}/6)", flush=True)
        if attempt == 5:
            raise
digest = hashlib.sha256()
with filename.open("rb") as downloaded:
    for chunk in iter(lambda: downloaded.read(1024*1024), b""):
        digest.update(chunk)
if digest.hexdigest() != expected:
    raise RuntimeError("Gradle distribution checksum mismatch")
print(f"Verified official Gradle distribution: {filename}")
