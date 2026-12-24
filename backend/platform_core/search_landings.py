"""Publish a small set of researched student resources without replacing CMS edits."""
import json
from pathlib import Path

from django.db import transaction

from .models import ContentPage
from .national_directory import MANAGER


@transaction.atomic
def sync_search_landings():
    fixtures = Path(__file__).resolve().parent.parent / 'fixtures'
    guides = json.loads((fixtures / 'search-guides.json').read_text(encoding='utf-8'))
    guides += json.loads((fixtures / 'student-resources.json').read_text(encoding='utf-8'))
    originals = {row['path']: row for row in json.loads((fixtures / 'public-content.json').read_text(encoding='utf-8'))}
    result = {'created': [], 'updated': [], 'preserved': []}
    for guide in guides:
        path = guide['path']
        page = ContentPage.objects.filter(path=path).first()
        if page is None:
            # Existing calculator and comparison routes must not be resurrected after removal.
            if path not in ('/best-colleges', '/student-tools', '/results', '/application-forms'):
                result['preserved'].append(path)
                continue
            ContentPage.objects.create(**guide)
            result['created'].append(path)
            continue
        if page.deleted_at:
            continue
        if not page.published:
            result['preserved'].append(path)
            continue
        fields = []
        if path == '/compare':
            if page.discovery_data.get('managed_by') != MANAGER:
                result['preserved'].append(path)
                continue
            # This page now includes a rendered guide, FAQs and a usable comparison tool.
            for field in ('indexable',):
                if getattr(page, field) != guide[field]:
                    setattr(page, field, guide[field]); fields.append(field)
        elif path == '/emi-calculator':
            original = originals.get(path, {})
            for field in ('description', 'body_html', 'faqs', 'source_urls'):
                if getattr(page, field) == original.get(field) and getattr(page, field) != guide[field]:
                    setattr(page, field, guide[field]); fields.append(field)
        if fields:
            # A genuine edit, not a feed check or a fabricated editorial verification date.
            page.legacy_updated_at = None
            page.save(update_fields=[*fields, 'legacy_updated_at', 'updated_at'])
            result['updated'].append({'path': path, 'fields': fields})
        else:
            result['preserved'].append(path)
    return result
