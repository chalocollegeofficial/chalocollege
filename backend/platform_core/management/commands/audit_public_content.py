import json
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup
from django.core.management.base import BaseCommand, CommandError
from platform_core.models import ContentPage, PageRedirect
from platform_core.national_directory import directory_rows, facets
from platform_core.public_routes import page_path, public_url, route_map


def load_legacy_redirects():
    path = Path(__file__).resolve().parents[3] / 'fixtures/legacy-public-redirects.json'
    return {rule['source']: rule['destination'] for rule in json.loads(path.read_text())} if path.exists() else {}


class Command(BaseCommand):
    help = "Audit published metadata, FAQs, legacy redirect targets, and template-aware internal reachability."

    def handle(self, *args, **options):
        pages = {page_path(page): page for page in ContentPage.objects.filter(published=True, indexable=True)}
        published = {page_path(page) for page in ContentPage.objects.filter(published=True)}
        redirects = load_legacy_redirects()
        redirects = {source: public_url(target) for source, target in redirects.items()}
        redirects.update(route_map())
        common = {"/", "/about", "/services", "/colleges", "/blog", "/get-pg", "/mentorship", "/contact", "/register-pg", "/emi-calculator", "/editorial-policy", "/college-data-methodology", "/authors/aao-college-team"}
        common.update({'/locations', '/courses', '/compare', '/best-colleges', '/exams', '/exams/updates', '/streams', '/scholarships', '/student-tools', '/results', '/application-forms'})
        choices = facets(directory_rows())
        edges = {}
        errors = []
        for path, page in pages.items():
            soup = BeautifulSoup(page.body_html, "html.parser")
            links = set(common)
            for link in soup.find_all("a", href=True):
                parsed = urlsplit(urljoin("https://aaocollege.com" + path, link["href"]))
                if parsed.netloc in ("aaocollege.com", "www.aaocollege.com"):
                    links.add(parsed.path.rstrip("/") or "/")
            if path == "/":
                links.update(page_path(item) for item in pages.values() if item.kind == "guide")
            kind = {public_url(source): kind for source, kind in {"/colleges": "college", "/blog": "blog", "/get-pg": "pg"}.items()}.get(path)
            if kind:
                links.update(page_path(item) for item in pages.values() if item.kind == kind)
            # These links are emitted by the server templates, not stored in body_html.
            if path == public_url('/locations'):
                links.update(item['path'] for item in [*choices['states'], *choices['cities']])
            if path == '/courses':
                links.update(item['path'] for item in [*choices['degrees'], *choices['streams']] if item['count'])
            discovery_kind = {public_url(source): kind for source, kind in {'/exams': 'exam', '/streams': 'stream', '/scholarships': 'scholarship'}.items()}.get(path)
            if discovery_kind:
                links.update(page_path(item) for item in pages.values() if item.kind == discovery_kind)
            edges[path] = {redirects.get(target, target) for target in links}
            if not page.title.strip() or not page.description.strip() or not page.heading.strip():
                errors.append(f"Missing title, description, or heading: {path}")
            generated_faqs = page.kind == 'college' or (page.discovery_data.get('type') == 'directory' and page.discovery_data.get('view') == 'compare')
            if not page.faqs and not generated_faqs:
                errors.append(f"Missing visible FAQs: {path}")
            if "\"@type\": \"FAQPage\"" in json.dumps(page.structured_data):
                errors.append(f"Retired FAQ schema present: {path}")
        for field in ("title", "description"):
            duplicates = [value for value, count in Counter(getattr(page, field) for page in pages.values()).items() if count > 1]
            if duplicates:
                errors.append(f"Duplicate {field} values: {len(duplicates)}")
        visited, queue = set(), ["/"]
        while queue:
            path = queue.pop()
            if path in visited or path not in pages:
                continue
            visited.add(path)
            queue.extend(edges.get(path, set()) - visited)
        missing = sorted(set(pages) - visited)
        errors.extend(f"Not internally reachable: {path}" for path in missing)
        for source, target in redirects.items():
            if target not in published:
                errors.append(f"Redirect target missing: {source} -> {target}")
        self.stdout.write(f"Published pages: {len(pages)}; internally reachable: {len(visited)}; legacy redirects: {len(redirects)}")
        if errors:
            raise CommandError("\n".join(errors[:30]))
        self.stdout.write("Content audit passed: metadata, FAQs, redirect targets, and internal reachability.")
