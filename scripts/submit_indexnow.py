#!/usr/bin/env python3
"""Notify participating IndexNow engines of changed public AaoCollege URLs.

Google Search Console is separate. An HTTP 200/202 is a notification receipt,
not proof of crawling, indexing, ranking, or inclusion in any AI answer.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.parse import quote, unquote, urlsplit
from urllib.request import Request, urlopen

SITE = "https://aaocollege.com"
API = "http://127.0.0.1:8200/api/v1/public/search-index/"
ENDPOINT = "https://api.indexnow.org/indexnow"
PRIVATE = ("/api", "/admin", "/dashboard", "/login", "/data-admin", "/downloads")


def substantive(value):
    if isinstance(value, dict):
        return {key: substantive(item) for key, item in value.items() if key not in ("checkedAt", "last_checked_at", "expiresAt")}
    if isinstance(value, list):
        return [substantive(item) for item in value]
    return value


def public_url(path):
    decoded = unquote(path)
    if (not path.startswith("/") or "//" in decoded or re.search(r"[?#\\\s\x00-\x1f\x7f]", decoded)
            or any(part in (".", "..") for part in decoded.split("/"))
            or any(decoded == root or decoded.startswith(root + "/") for root in PRIVATE)):
        raise ValueError("The publication index contains an ineligible URL.")
    return SITE + quote(path, safe="/!$&'()*+,;=:@%~-._")


def request_bytes(request):
    with urlopen(request, timeout=30) as response:
        body = response.read(2_000_001)
        if len(body) > 2_000_000:
            raise ValueError("Publication response exceeds the bounded batch size.")
        return response.status, body


def publication_snapshot():
    result, cursor, seen = {}, "", set()
    while True:
        status, body = request_bytes(Request(API + "?after=" + quote(cursor, safe="")))
        if status != 200:
            raise RuntimeError("Publication index unavailable; no notification state was changed.")
        batch = json.loads(body)
        for page in batch["pages"]:
            url = public_url(page["path"])
            fingerprint = {key: page.get(key) for key in ("title", "heading", "description", "last_modified")}
            if page.get("kind") in ("exam", "scholarship", "stream") and page.get("last_modified") is None:
                status, content = request_bytes(Request("http://127.0.0.1:8200/api/v1/public/page/?path=" + quote(page["path"], safe="")))
                if status != 200:
                    raise RuntimeError("A managed public page is unavailable; notification deferred.")
                content = json.loads(content)
                fingerprint["managed_content"] = substantive({key: content.get(key) for key in ("discovery_data", "body_html", "faqs", "source_urls")})
            result[url] = hashlib.sha256(json.dumps(fingerprint, sort_keys=True).encode()).hexdigest()
        following = batch["next_cursor"]
        if following is None:
            return result
        if not isinstance(following, str) or not following or following == cursor or following in seen:
            raise ValueError("Publication pagination did not advance.")
        seen.add(following)
        cursor = following


def notify(config, state_path, dry_run=False):
    key = config["key"]
    if not re.fullmatch(r"[a-f0-9]{32}", key):
        raise ValueError("Invalid IndexNow verification key.")
    key_location = SITE + "/" + key + ".txt"
    current = publication_snapshot()  # Failure must not look like a mass unpublication.
    previous = json.loads(state_path.read_text(encoding="utf-8"))["pages"] if state_path.exists() else {}
    for url in previous:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.netloc != "aaocollege.com" or parsed.query or parsed.fragment or public_url(parsed.path) != url:
            raise ValueError("Stored notification state contains an ineligible URL.")
    added_changed = sorted(url for url, fingerprint in current.items() if previous.get(url) != fingerprint)
    removed = sorted(set(previous) - set(current))
    urls = added_changed + removed
    report = {"published_urls": len(current), "added_or_changed": len(added_changed), "removed": len(removed),
              "submitted": 0, "response_codes": [], "verification_pending": False, "dry_run": dry_run}
    if dry_run or not urls:
        return report
    status, proof = request_bytes(Request(key_location))
    if status != 200 or proof.decode("utf-8").strip() != key:
        raise ValueError("The public IndexNow ownership file could not be verified.")
    for offset in range(0, len(urls), 10000):
        batch = urls[offset:offset + 10000]
        payload = {"host": "aaocollege.com", "key": key, "keyLocation": key_location, "urlList": batch}
        request = Request(ENDPOINT, data=json.dumps(payload).encode("utf-8"), method="POST",
                          headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "AaoCollege-IndexNow/1.0"})
        status, _body = request_bytes(request)
        if status not in (200, 202):
            raise RuntimeError("IndexNow did not acknowledge the notification; state retained for retry.")
        report["response_codes"].append(status)
        report["verification_pending"] |= status == 202
        report["submitted"] += len(batch)
    state = {"pages": current, "last_notification_at": datetime.now(timezone.utc).isoformat(), "receipt": report}
    temporary = state_path.with_suffix(".next")
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        json.dump(state, handle)
    temporary.replace(state_path)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=Path("/srv/aaocollege/shared/indexnow.json"))
    parser.add_argument("--state", type=Path, default=Path("/srv/aaocollege/ops/indexnow-state/state.json"))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    print(json.dumps(notify(json.loads(args.config.read_text(encoding="utf-8")), args.state, args.dry_run)))
