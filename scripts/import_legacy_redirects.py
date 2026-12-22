import argparse
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
args = parser.parse_args()
redirects = []
for line in args.source.read_text(encoding="utf-8").splitlines():
    parts = line.split()
    if len(parts) < 3 or parts[2].rstrip("!") not in ("301", "302"):
        continue
    source, destination = parts[:2]
    if not source.startswith("/") or not destination.startswith("/") or source == destination or "*" in source:
        continue
    redirects.append({"source": source, "destination": destination, "permanent": parts[2].startswith("301")})
output = Path("apps/web/src/data/legacy-redirects.json")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(redirects, indent=2), encoding="utf-8")
backend_output = Path("backend/fixtures/legacy-public-redirects.json")
backend_output.parent.mkdir(parents=True, exist_ok=True)
backend_output.write_text(json.dumps(redirects, indent=2), encoding="utf-8")
print(f"Preserved {len(redirects)} legacy redirects")
