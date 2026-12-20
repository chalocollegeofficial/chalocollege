"""Automatically cache public notices from a fixed set of official exam sources."""

import asyncio
from datetime import date, datetime, timedelta
import hashlib
import logging
import re
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo

from asgiref.sync import sync_to_async
from bs4 import BeautifulSoup
from django.db import close_old_connections
from django.db.models import Q
from django.utils import timezone
import httpx

from .models import ExamFeedState

logger = logging.getLogger(__name__)
INDIA = ZoneInfo("Asia/Kolkata")
REFRESH_SECONDS = 15 * 60
MAX_BYTES = 4 * 1024 * 1024
SOURCES = {
    "nta-board": ("https://nta.ac.in/NoticeBoardArchive", "National Testing Agency"),
    "nta-notices": ("https://www.nta.gov.in/notices/", "National Testing Agency"),
    "gate-2027": ("https://gate2027.iitm.ac.in/notifications", "IIT Madras — GATE 2027"),
    "jee-advanced": ("https://jeeadv.ac.in/", "JEE (Advanced) - official examination portal"),
}


def official_url(url, base):
    try:
        absolute = urljoin(base, url)
        parsed = urlsplit(absolute)
        port = parsed.port
    except ValueError:
        return None
    host = (parsed.hostname or "").lower()
    allowed = any(host == root or host.endswith("." + root) for root in (
        "nta.ac.in", "nta.gov.in", "nta.nic.in", "iitm.ac.in", "jeeadv.ac.in",
    )) or host == "cdnbbsr.s3waas.gov.in"
    if parsed.scheme != "https" or not allowed or parsed.username or parsed.password or port not in (None, 443):
        return None
    return absolute[:1500]


def parse_date(text):
    clean = re.sub(r"(\d)\s*(st|nd|rd|th)\b", r"\1", text, flags=re.I)
    clean = " ".join(clean.replace(",", " ").split())
    for pattern in ("%Y-%m-%d", "%d %B %Y", "%d %b %Y", "%B %d %Y"):
        try:
            return datetime.strptime(clean, pattern).date()
        except ValueError:
            pass
    return None


def exam_name(title):
    for pattern, label in (
        (r"JEE.{0,5}Advanced", "JEE (Advanced)"),
        (r"CUET\s*\(?\s*PG", "CUET PG"), (r"CUET", "CUET UG"),
        (r"CMAT", "CMAT"), (r"JEE", "JEE Main"), (r"NEET", "NEET UG"),
        (r"NIFT", "NIFT"), (r"CSIR", "CSIR NET"), (r"UGC.{0,4}NET", "UGC NET"),
        (r"AISSEE|Sainik", "AISSEE"), (r"NCET", "NCET"),
    ):
        if re.search(pattern, title, re.I):
            year = re.search(r"20\d{2}", title)
            return f"{label} {year.group()}" if year else label
    return "NTA exam notice"


def make_notice(key, headline, href, now, *, exam=None, published=None, document_date=None, detail="", valid_until=None):
    base, source = SOURCES[key]
    link = official_url(href, base)
    if not link or not headline.strip():
        return None
    source_date = published or document_date
    today = now.astimezone(INDIA).date()
    if source_date and source_date > today:
        return None
    # An un-dated page must not masquerade as freshly published news.
    if not source_date:
        return None
    expiry = min(source_date + timedelta(days=30), valid_until + timedelta(days=1)) if valid_until else source_date + timedelta(days=30)
    expires_at = datetime.combine(expiry, datetime.min.time(), tzinfo=INDIA)
    return {
        "id": hashlib.sha256(f"{key}:{headline}:{link}".encode()).hexdigest()[:24],
        "exam": (exam or exam_name(headline))[:80],
        "headline": " ".join(headline.split())[:500],
        "detail": " ".join(detail.split())[:600] or "Read the official notice for dates, eligibility, and instructions. Check the issuing authority for any later corrections.",
        "href": link,
        "source": source,
        "publishedAt": published.isoformat() if published else None,
        "documentDate": document_date.isoformat() if document_date else None,
        "checkedAt": today.isoformat(),
        "expiresAt": expires_at.isoformat(),
        "status": "Notice",
    }


def parse_source(key, html, now):
    soup = BeautifulSoup(html, "html.parser")
    for unsafe in soup(["script", "style", "noscript"]):
        unsafe.decompose()
    notices = []
    if key == "nta-board":
        rows = soup.select("#tbl tbody tr")
        if not rows:
            raise ValueError("source_markup_changed")
        for row in rows[:80]:
            title, link = row.select_one("content"), row.select_one('a[href]')
            if not title or not link:
                continue
            # This timestamp is a document filename date, not a publication date.
            stamp = re.search(r"Notice_(20\d{6})", link["href"])
            try:
                document_date = datetime.strptime(stamp.group(1), "%Y%m%d").date() if stamp else None
            except ValueError:
                continue
            notices.append(make_notice(key, title.get_text(" ", strip=True), link["href"], now, document_date=document_date))
    elif key == "nta-notices":
        rows = soup.select(".nta-notice")
        if not rows:
            raise ValueError("source_markup_changed")
        for row in rows[:80]:
            title, link, stamp = row.select_one(".nta-notice__title"), row.select_one("a.nta-notice__file[href]"), row.select_one("time[datetime]")
            if not title or not link or not stamp:
                continue
            tag, summary = row.select_one(".nta-tag"), row.select_one(".nta-notice__summary")
            valid_until = None
            for term in row.select("dt"):
                if term.get_text(strip=True).lower() == "valid until":
                    value = term.find_next_sibling("dd")
                    valid_until = parse_date(value.get_text(" ", strip=True)) if value else None
            notices.append(make_notice(key, title.get_text(" ", strip=True), link["href"], now,
                exam=tag.get_text(" ", strip=True) if tag else None,
                published=parse_date(stamp["datetime"]), valid_until=valid_until,
                detail=summary.get_text(" ", strip=True) if summary else ""))
    elif key == "jee-advanced":
        rows = soup.select(".ann-card")
        if not rows:
            raise ValueError("source_markup_changed")
        for row in rows[:40]:
            text = row.select_one(".announcement__text")
            stamp = row.select_one(".ann-date")
            if not text or not stamp:
                continue
            published_match = re.search(r"Posted on ([A-Za-z]+ \d{1,2}, \d{4})", stamp.get_text(" ", strip=True))
            published = parse_date(published_match.group(1)) if published_match else None
            headline = text.get_text(" ", strip=True)
            link = text.find("a", href=True)
            notice = make_notice(key, headline, link["href"] if link else SOURCES[key][0], now, published=published)
            event_match = re.search(r"will be held on ([A-Za-z]+ \d{1,2}, \d{4})", headline)
            exam_date = parse_date(event_match.group(1)) if event_match else None
            if notice and exam_date:
                notice["events"] = [{"label": "Examination date", "date": exam_date.isoformat(), "source_url": notice["href"]}]
                notice["expiresAt"] = datetime.combine(exam_date + timedelta(days=1), datetime.min.time(), tzinfo=INDIA).isoformat()
                notice["status"] = "Upcoming"
            notices.append(notice)
    else:
        rows = soup.select("main table tbody tr")
        if not rows:
            raise ValueError("source_markup_changed")
        published = None
        for row in rows:
            cells = row.find_all("td", recursive=False)
            if len(cells) >= 2:
                published = parse_date(cells[0].get_text(" ", strip=True))
            if not cells or not published:
                continue
            title = cells[-1].get_text(" ", strip=True)
            link = cells[-1].find("a", href=True)
            notices.append(make_notice(key, title, link["href"] if link else SOURCES[key][0], now,
                exam="GATE 2027", published=published))
    result = [notice for notice in notices if notice]
    if not result:
        raise ValueError("no_dated_notices")
    return result


def fetch_source(key):
    url = SOURCES[key][0]
    with httpx.Client(timeout=httpx.Timeout(12, connect=5), follow_redirects=False,
                      headers={"User-Agent": "AaoCollege-ExamUpdates/1.0 (+https://aaocollege.com)"}) as client:
        for _ in range(4):
            with client.stream("GET", url) as response:
                if response.is_redirect:
                    url = official_url(response.headers.get("location", ""), url)
                    if not url:
                        raise ValueError("unapproved_redirect")
                    continue
                response.raise_for_status()
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) > MAX_BYTES:
                        raise ValueError("source_too_large")
                return body.decode(response.encoding or "utf-8", errors="replace")
    raise ValueError("too_many_redirects")


def refresh_due_exam_feeds(*, force=False, retry_errors=False):
    close_old_connections()
    try:
        for key in SOURCES:
            now = timezone.now()
            state, _ = ExamFeedState.objects.get_or_create(key=key)
            due = ExamFeedState.objects.filter(pk=state.pk)
            if not force:
                condition = Q(next_check_at__lte=now) | Q(next_check_at=None)
                if retry_errors:
                    condition |= ~Q(error_code="")
                due = due.filter(condition)
            # Claim before network I/O; concurrent worker instances skip this feed.
            if not due.update(attempted_at=now, next_check_at=now + timedelta(seconds=REFRESH_SECONDS), error_code=""):
                continue
            try:
                notices = parse_source(key, fetch_source(key), now)
            except Exception:
                # Preserve the last successful snapshot on timeout or markup drift.
                ExamFeedState.objects.filter(pk=state.pk).update(error_code="source_unavailable")
                logger.warning("Official exam source refresh will be retried: %s", key)
            else:
                ExamFeedState.objects.filter(pk=state.pk).update(notices=notices, synced_at=now, error_code="")
        from .discovery import sync_discovery_pages
        sync_discovery_pages()
    finally:
        close_old_connections()


def cached_exam_updates():
    now = timezone.now()
    notices = []
    seen = set()
    synced = []
    for state in ExamFeedState.objects.filter(key__in=SOURCES):
        if state.synced_at:
            synced.append(state.synced_at)
        for notice in state.notices:
            if datetime.fromisoformat(notice["expiresAt"]) <= now:
                continue
            identity = (notice["href"], notice["headline"])
            if identity not in seen:
                seen.add(identity)
                notices.append(notice)
    from .discovery import notice_path, exam_family
    from .models import ContentPage
    available = set(ContentPage.objects.filter(kind="exam", published=True).values_list("path", flat=True))
    notices = [{**item, "pagePath": path if (path := notice_path(item)) in available else None} for item in notices if exam_family(item)]
    notices.sort(key=lambda item: item.get("publishedAt") or item.get("documentDate") or "", reverse=True)
    return {"items": notices[:12], "lastSyncedAt": max(synced).isoformat() if synced else None,
            "refreshIntervalSeconds": REFRESH_SECONDS}


async def run_exam_feed_worker():
    first = True
    while True:
        try:
            await sync_to_async(refresh_due_exam_feeds, thread_sensitive=False)(retry_errors=first)
            from .scholarship_feed import refresh_scholarships
            await sync_to_async(refresh_scholarships, thread_sensitive=False)()
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.warning("Exam notice synchronization will retry after a cache failure.")
        first = False
        await asyncio.sleep(60)
