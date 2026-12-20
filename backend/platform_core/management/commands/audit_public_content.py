import json
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup
from django.core.management.base import BaseCommand, CommandError
from platform_core.models import ContentPage, PageRedirect


class Command(BaseCommand):
    help = "Audit published metadata, FAQs, legacy redirect targets, and template-aware internal reachability."

    def handle(self, *args, **options):
        pages = {page.path: page for page in ContentPage.objects.filter(published=True, indexable=True)}
        redirects_file = Path(__file__).resolve().parents[4] / "apps/web/src/data/legacy-redirects.json"
        redirects = {rule["source"]: rule["destination"] for rule in json.loads(redirects_file.read_text())} if redirects_file.exists() else {}
        redirects.update({rule.source: rule.page.path for rule in PageRedirect.objects.select_related("page")})
        common = {"/", "/about", "/services", "/colleges", "/blog", "/get-pg", "/mentorship", "/contact", "/register-pg", "/emi-calculator", "/editorial-policy", "/college-data-methodology", "/authors/aao-college-team"}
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
                links.update(item.path for item in pages.values() if item.kind == "guide")
            kind = {"/colleges": "college", "/blog": "blog", "/get-pg": "pg"}.get(path)
            if kind:
                links.update(item.path for item in pages.values() if item.kind == kind)
            edges[path] = {redirects.get(target, target) for target in links}
            if not page.title.strip() or not page.description.strip() or not page.heading.strip():
                errors.append(f"Missing title, description, or heading: {path}")
            if not page.faqs:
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
            if target not in pages:
                errors.append(f"Redirect target missing: {source} -> {target}")
        self.stdout.write(f"Published pages: {len(pages)}; internally reachable: {len(visited)}; legacy redirects: {len(redirects)}")
        if errors:
            raise CommandError("\n".join(errors[:30]))
        self.stdout.write("Content audit passed: metadata, FAQs, redirect targets, and internal reachability.")
