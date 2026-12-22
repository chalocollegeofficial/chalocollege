"""Refresh only explicitly matched official scholarship announcements."""
from datetime import datetime, timedelta
import re

from bs4 import BeautifulSoup
from django.db.models import Q
from django.db import close_old_connections
from django.utils import timezone
import httpx

from .models import ExamFeedState

SOURCE = "https://scholarships.gov.in/"
KEY = "nsp-scholarships"


def parse_scholarship_announcements(html, now):
    soup = BeautifulSoup(html, "html.parser")
    candidates = []
    for node in soup.select('p, li, div, marquee'):
        value = node.get_text(' ', strip=True)
        if len(value) < 1300 and 'CSSS' in value and 'fresh applications' in value.lower():
            candidates.append(value)
    if not candidates:
        return []
    text = min(candidates, key=len)
    match = re.search(r'Last date[^.]*?(\d{2}-\d{2}-\d{4})', text, re.I)
    if not match:
        return []
    try:
        deadline = datetime.strptime(match.group(1), '%d-%m-%Y').date()
    except ValueError:
        return []
    if not now.year-1 <= deadline.year <= now.year+1:
        return []
    return [{"slug":"pm-usp-central-sector", "deadline":deadline.isoformat(), "source_url":SOURCE}]


def refresh_scholarships():
    close_old_connections()
    try:
        _refresh_scholarships()
    finally:
        close_old_connections()


def _refresh_scholarships():
    now = timezone.now()
    state, _ = ExamFeedState.objects.get_or_create(key=KEY)
    claimed = ExamFeedState.objects.filter(pk=state.pk).filter(Q(next_check_at__lte=now) | Q(next_check_at=None))
    if not claimed.update(attempted_at=now, next_check_at=now+timedelta(hours=1)):
        return
    try:
        # Fixed official destination; no user-supplied URL or redirect is followed.
        with httpx.Client(timeout=12, follow_redirects=False, headers={"User-Agent":"AaoCollege-Scholarships/1.0 (+https://aaocollege.com)"}) as client:
            with client.stream('GET', SOURCE) as response:
                response.raise_for_status()
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) > 4*1024*1024:
                        raise ValueError('source_too_large')
        html = body.decode('utf-8', errors='replace')
        if 'scholarship' not in html.lower():
            raise ValueError('source_markup_changed')
        values = parse_scholarship_announcements(html, now)
    except Exception:
        ExamFeedState.objects.filter(pk=state.pk).update(error_code='source_unavailable')
        return
    ExamFeedState.objects.filter(pk=state.pk).update(notices=values, synced_at=now, error_code='')
    from .discovery import sync_discovery_pages
    sync_discovery_pages()
