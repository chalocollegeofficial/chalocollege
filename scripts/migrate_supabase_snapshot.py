"""Prepare, import and reconcile an owner-authorized Supabase SQL snapshot.

Private exports, binaries and migration credentials must remain outside Git.
The source is read-only; the destination accepts only a registered manifest.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import csv
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.parse import quote, unquote, urlsplit

import httpx
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "vavkmgwwhhykktqrmwdm"
ORIGIN = f"https://{SOURCE}.supabase.co"
MAX_BYTES = 24 * 1024 * 1024
SOURCE_URL = re.compile(rf"https://{SOURCE}\.supabase\.co/storage/v1/object/public/[^\s\"'<>\\]+")


def sha(value):
    return hashlib.sha256(value).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()


def read_snapshot(path):
    if path.suffix.lower() == ".csv":
        csv.field_size_limit(25_000_000)
        with path.open(encoding="utf-8-sig", newline="") as handle:
            snapshot = json.loads(next(csv.DictReader(handle))["aaocollege_migration_snapshot"])
    else:
        snapshot = json.loads(path.read_text(encoding="utf-8"))
    if snapshot.get("project") != SOURCE or not isinstance(snapshot.get("tables"), dict):
        raise ValueError("Unexpected source snapshot.")
    inventory = {f"{row['schema']}.{row['table']}" for row in snapshot["table_inventory"]}
    if not inventory.issubset(snapshot["tables"]) or not {"auth.users", "auth.identities", "storage.buckets", "storage.objects"}.issubset(snapshot["tables"]):
        raise ValueError("The source export omits inventoried tables, identities or storage metadata.")
    return snapshot


def prepare(snapshot, folder):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "files").mkdir(exist_ok=True)
    # Retain the complete private snapshot independently of the deployment repository.
    (folder / "source-snapshot.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
    buckets = {row["id"]: row["public"] is True for row in snapshot["tables"]["storage.buckets"]}
    sources = {}
    for row in snapshot["tables"]["storage.objects"]:
        relative = f"{row['bucket_id']}/{row['name']}"
        sources[relative] = {"url": ORIGIN + "/storage/v1/object/public/" + quote(relative, safe="/"),
            "expected_bytes": int((row.get("metadata") or {}).get("size", 0))}
    # Cover retained website URLs even when an old file is no longer referenced by a table.
    for file in (ROOT / "backend/fixtures").glob("*.json"):
        for url in SOURCE_URL.findall(file.read_text(encoding="utf-8")):
            relative = unquote(urlsplit(url).path.split("/storage/v1/object/public/", 1)[1])
            sources.setdefault(relative, {"url": url, "expected_bytes": 0})
    source_client = httpx.Client(timeout=60, follow_redirects=False, transport=httpx.HTTPTransport(retries=2), limits=httpx.Limits(max_connections=4, max_keepalive_connections=4))
    def download(item):
        relative, source = item
        source_key = f"supabase:{SOURCE}:{relative}"
        asset_id = sha(source_key.encode())
        target = folder / "files" / asset_id
        if not target.exists():
            # No redirects, arbitrary hosts or source credentials in URLs.
            for attempt in range(3):
                data = bytearray()
                try:
                    with source_client.stream("GET", source["url"]) as response:
                        response.raise_for_status()
                        for chunk in response.iter_bytes():
                            data.extend(chunk)
                            if len(data) > MAX_BYTES:
                                raise ValueError("Source file exceeds the migration limit.")
                    break
                except httpx.TransportError:
                    if attempt == 2:
                        raise
            target.write_bytes(data)
        data = target.read_bytes()
        if not data or len(data) > MAX_BYTES or source["expected_bytes"] and len(data) != source["expected_bytes"]:
            raise ValueError("A source file's size differs from the storage inventory.")
        bucket = relative.split("/", 1)[0]
        return asset_id, {"source_key": source_key, "source_url": source["url"], "checksum": sha(data),
            "byte_length": len(data), "is_public": buckets.get(bucket, False) and bucket != "secure-documents"}
    assets, failures = {}, []
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures = {executor.submit(download, item): item[0] for item in sources.items()}
        for index, future in enumerate(as_completed(futures), 1):
            try:
                identifier, metadata = future.result()
                assets[identifier] = metadata
            except Exception as error:
                failures.append({"source": futures[future], "error": type(error).__name__})
            if index % 50 == 0:
                print(json.dumps({"prepared_files": index, "total": len(sources)}), flush=True)
    source_client.close()
    if failures:
        (folder / "download-failures.json").write_text(json.dumps(failures, indent=2), encoding="utf-8")
        raise RuntimeError(f"{len(failures)} source files failed. Details are in the private migration directory; no destination changes made.")
    manifest = {"checksum": sha(canonical(snapshot)), "exported_at": snapshot["exported_at"], "inventory": snapshot["table_inventory"],
        "counts": {table: len(rows) for table, rows in snapshot["tables"].items()},
        "records": {table: {str(row["id"]): sha(canonical(row)) for row in rows} for table, rows in snapshot["tables"].items()}, "assets": assets}
    (folder / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"source_tables": len(manifest["counts"]), "source_rows": sum(manifest["counts"].values()), "files": len(assets), "bytes": sum(a["byte_length"] for a in assets.values()), "private_files": sum(not a["is_public"] for a in assets.values())}), flush=True)


class Destination:
    def __init__(self, origin, email, password):
        parsed = urlsplit(origin)
        if parsed.scheme != "https" or parsed.hostname not in {"aaocollege-api.onrender.com", "api.aaocollege.com"}:
            raise ValueError("Use the authorized HTTPS AaoCollege API origin.")
        self.client = httpx.Client(base_url=origin.rstrip("/"), timeout=90, transport=httpx.HTTPTransport(retries=2), headers={"Origin": origin, "Referer": origin + "/"})
        self.csrf = ""
        self.post("auth/login/", {"email": email, "password": password})
        self.csrf = ""
        me = self.client.get("/api/v1/auth/me/")
        me.raise_for_status()
        if "team.manage" not in me.json()["capabilities"]:
            raise ValueError("Owner access is required.")

    def post(self, path, data=None, files=None):
        if not self.csrf:
            csrf = self.client.get("/api/v1/auth/csrf/")
            csrf.raise_for_status()
            self.csrf = csrf.json()["csrfToken"]
        kwargs = {"data": data, "files": files} if files else {"json": data}
        response = self.client.post("/api/v1/" + path, headers={"X-CSRFToken": self.csrf}, **kwargs)
        if not response.is_success:
            # Never include a request, private payload, file path or password in errors.
            detail = response.json().get("detail", "Destination rejected this operation") if "application/json" in response.headers.get("content-type", "") else "Destination unavailable"
            raise RuntimeError(f"Migration request failed ({response.status_code}): {detail}")
        return response.json()

    def report(self):
        response = self.client.get("/api/v1/system/migration/")
        response.raise_for_status()
        return response.json()

    def close(self):
        try:
            self.post("auth/logout/", {})
        finally:
            self.client.close()


def reconcile(manifest, report):
    expected = {(table, row_id): checksum for table, rows in manifest["records"].items() for row_id, checksum in rows.items()}
    actual = {(row["table_name"], row["source_id"]): row["checksum"] for row in report.get("records", [])}
    record_errors = sum(actual.get(key) != checksum for key, checksum in expected.items()) + len(set(actual) - set(expected))
    actual_assets = {row["id"]: row for row in report.get("assets", [])}
    asset_errors = sum(identifier not in actual_assets or any(actual_assets[identifier][key] != item[key] for key in ("checksum", "byte_length", "is_public")) for identifier, item in manifest["assets"].items())
    return {"row_mismatches": record_errors, "file_mismatches": asset_errors, "rows": len(actual), "files": len(actual_assets), "bytes": report.get("media_bytes", 0), "completed_at": report.get("completed_at")}


def upload(snapshot, folder, origin):
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    if manifest["checksum"] != sha(canonical(snapshot)):
        raise ValueError("The prepared manifest belongs to a different source snapshot.")
    password = os.getenv("MIGRATION_ADMIN_PASSWORD", "")
    if not password:
        raise ValueError("Set MIGRATION_ADMIN_PASSWORD privately in the ignored .env.migration file.")
    destination = Destination(origin, os.getenv("MIGRATION_ADMIN_EMAIL", "admin@aaocollege.com"), password)
    try:
        backup_path = folder / "destination-before-import.json"
        if not backup_path.exists():
            backup = {}
            for resource in ("cms/pages/", "crm/leads/", "crm/follow-ups/", "team/users/", "team/roles/", "crm/options/"):
                response = destination.client.get("/api/v1/" + resource)
                response.raise_for_status()
                data = response.json()
                if isinstance(data, dict) and "results" in data:
                    rows = data["results"]
                    while data.get("next"):
                        next_url = urlsplit(data["next"])
                        if next_url.hostname != urlsplit(origin).hostname:
                            raise ValueError("Unexpected destination pagination origin.")
                        response = destination.client.get(data["next"])
                        response.raise_for_status()
                        data = response.json()
                        rows.extend(data["results"])
                    backup[resource] = rows
                else:
                    backup[resource] = data
            backup_path.write_text(json.dumps(backup, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps({"destination_backup_saved": True}), flush=True)
        destination.post("system/migration/", {"action": "register", **manifest})
        current = destination.report()
        if current.get("completed_at"):
            result = reconcile(manifest, current)
            if result["row_mismatches"] or result["file_mismatches"]:
                raise RuntimeError("The completed destination differs from the original manifest.")
            print(json.dumps(result), flush=True)
            return
        present = {row["id"]: row for row in current.get("assets", [])}
        pending = []
        for identifier, asset in manifest["assets"].items():
            previous = present.get(identifier)
            if previous:
                if any(previous[key] != asset[key] for key in ("checksum", "byte_length", "is_public")):
                    raise RuntimeError("An existing destination file differs; it was preserved.")
                continue
            pending.append((identifier, asset))
        def upload_file(item):
            identifier, asset = item
            file = folder / "files" / identifier
            if sha(file.read_bytes()) != asset["checksum"]:
                raise ValueError("A locally staged file changed after preparation.")
            metadata = {key: str(value).lower() if isinstance(value, bool) else str(value) for key, value in asset.items()}
            with file.open("rb") as handle:
                destination.post("system/migration/assets/", metadata, files={"file": ("source-file", handle, "application/octet-stream")})
        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [executor.submit(upload_file, item) for item in pending]
            try:
                for index, future in enumerate(as_completed(futures), len(manifest["assets"]) - len(pending) + 1):
                    future.result()
                    if index % 25 == 0:
                        print(json.dumps({"uploaded_files": index, "total": len(manifest["assets"])}), flush=True)
            except Exception:
                for future in futures:
                    future.cancel()
                raise
        for table, rows in snapshot["tables"].items():
            for offset in range(0, len(rows), 20):
                destination.post("system/migration/", {"action": "rows", "table": table, "rows": rows[offset:offset + 20]})
            print(json.dumps({"imported_table": table, "rows": len(rows)}), flush=True)
        result = reconcile(manifest, destination.report())
        if result["row_mismatches"] or result["file_mismatches"]:
            raise RuntimeError("Destination reconciliation failed. The source remains unchanged.")
        destination.post("system/migration/", {"action": "complete"})
        result = reconcile(manifest, destination.report())
        (folder / "verification.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
        print(json.dumps(result), flush=True)
    finally:
        destination.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=["prepare", "upload"])
    parser.add_argument("--snapshot", type=Path, required=True)
    parser.add_argument("--folder", type=Path, default=ROOT / ".local/supabase-migration")
    parser.add_argument("--api-url", default="https://aaocollege-api.onrender.com")
    args = parser.parse_args()
    load_dotenv(ROOT / ".env.migration")
    snapshot = read_snapshot(args.snapshot)
    if args.operation == "prepare":
        prepare(snapshot, args.folder)
    else:
        upload(snapshot, args.folder, args.api_url)
