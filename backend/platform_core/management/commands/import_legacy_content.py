import json
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup
from django.core.management.base import BaseCommand, CommandError
from django.utils.dateparse import parse_datetime
from platform_core.content import clean_html
from platform_core.models import ContentPage


def kind_for(path):
    if path.startswith("/colleges/"):
        return "course" if "/courses/" in path else "college" if not path.endswith("/courses") else "course-list"
    if path.startswith("/blog/"):
        return "blog"
    if path.startswith("/get-pg/"):
        return "pg"
    if path.startswith(("/colleges-in/", "/courses/", "/pg-in/")):
        return "guide"
    return "page"


def useful_faqs(heading, kind):
    subject = heading.removesuffix(" | Aao College")
    if kind in ("college", "course", "course-list"):
        return [
            {"question": f"How should I verify the information about {subject}?", "answer": "Use the published details as a starting point, then confirm current eligibility, fees, approvals, admission dates, and the full fee breakdown with the institution's official admissions team before applying."},
            {"question": "What should I compare before choosing this college or course?", "answer": "Compare the exact course, recognition, eligibility, total cost, location, learning facilities, and documented placement information. Ask for the latest official brochure and written clarification of any missing details."},
            {"question": "Can I request help with my application?", "answer": "Yes. Submit the counseling enquiry form with the college or course you are interested in. A counselor can help you organize your questions and application steps; admission depends on the institution's own eligibility and selection process."},
        ]
    if kind == "pg":
        return [
            {"question": f"How do I check availability at {subject}?", "answer": "Room availability and rents can change. Ask the property manager to confirm the room type, current rent, deposit, food arrangements, and move-in date before making a payment."},
            {"question": "What should I check before booking student accommodation?", "answer": "Visit or request a live viewing, verify the address, review the agreement and refund conditions, and confirm safety arrangements, travel time, utilities, and house rules."},
        ]
    return [
        {"question": f"How can I use this {('article' if kind == 'blog' else 'page')} about {subject}?", "answer": "Use the information and linked resources to prepare your own college, course, accommodation, or admission questions. Time-sensitive details should be checked against the relevant official institution or authority."},
        {"question": "How can I get personalized guidance?", "answer": "Use the counseling form or contact page and describe your course, location, and application questions. Advice should be considered alongside the official eligibility, fees, and admission rules for your chosen institution."},
    ]


class Command(BaseCommand):
    help = "Import existing public HTML snapshots without changing URLs. Never imports private CRM or authentication data."

    def add_arguments(self, parser):
        parser.add_argument("--legacy-root", type=Path)
        parser.add_argument("--fixture", type=Path)
        parser.add_argument("--export", type=Path)

    def handle(self, *args, **options):
        records = []
        if options["fixture"]:
            records = json.loads(options["fixture"].read_text(encoding="utf-8"))
        elif options["legacy_root"]:
            root = options["legacy_root"].resolve()
            paths = set()
            for sitemap in (root / "public").glob("sitemap-*.xml"):
                tree = ET.fromstring(sitemap.read_text(encoding="utf-8"))
                for url in tree.findall("{*}url"):
                    location = url.find("{*}loc")
                    if location is not None and location.text:
                        paths.add(urlsplit(location.text).path.rstrip("/") or "/")
            for path in sorted(paths):
                filename = root / "dist" / path.lstrip("/") / "index.html"
                if not filename.is_file():
                    raise CommandError(f"Missing snapshot for {path}")
                soup = BeautifulSoup(filename.read_text(encoding="utf-8"), "html.parser")
                main = soup.select_one("#root main")
                if not main or not main.h1:
                    raise CommandError(f"No public content for {path}")
                heading = main.h1.get_text(" ", strip=True)
                main.h1.decompose()
                title = soup.title.get_text(strip=True) if soup.title else heading
                description = soup.find("meta", attrs={"name": "description"})
                schemas = []
                modified = None
                for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
                    try:
                        node = json.loads(script.string or "{}")
                        nodes = node if isinstance(node, list) else node.get("@graph", [node])
                        for item in nodes:
                            if item.get("@type") not in ("FAQPage", "Organization", "WebSite"):
                                schemas.append(item)
                                modified = modified or item.get("dateModified")
                    except (ValueError, AttributeError):
                        continue
                source_urls = sorted({a.get("href") for a in main.find_all("a", href=True) if a["href"].startswith("https://") and "aaocollege.com" not in urlsplit(a["href"]).netloc})
                kind = kind_for(path)
                records.append({"path": path, "kind": kind, "title": title[:200], "description": description.get("content", "")[:400] if description else "", "heading": heading[:300],
                                "body_html": clean_html(main.decode_contents()), "faqs": useful_faqs(heading, kind), "structured_data": schemas,
                                "source_urls": source_urls[:30], "author": "Aao College editorial team" if kind == "blog" else "",
                                "published": True, "indexable": True, "legacy_updated_at": modified})
        else:
            raise CommandError("Provide --legacy-root or --fixture")
        created = 0
        for record in records:
            record = dict(record)
            path = record.pop("path")
            if record.get("legacy_updated_at"):
                record["legacy_updated_at"] = parse_datetime(record["legacy_updated_at"])
            record["body_html"] = clean_html(record["body_html"])
            _, was_created = ContentPage.objects.get_or_create(path=path, defaults=record)
            created += was_created
        if options["export"]:
            options["export"].parent.mkdir(parents=True, exist_ok=True)
            options["export"].write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
        self.stdout.write(f"Imported {created} pages; preserved {len(records)-created} existing records. URLs retained: {len(records)}")
