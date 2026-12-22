import json
from pathlib import Path

from django.core.management.base import BaseCommand
from platform_core.faq_content import faqs_from_body
from platform_core.models import ContentPage


class Command(BaseCommand):
    help = "Ground imported FAQs in their existing page content. Preserve manually edited FAQ records."

    def add_arguments(self, parser):
        parser.add_argument("--fixture", type=Path, required=True)

    def handle(self, *args, **options):
        filename = options["fixture"]
        records = json.loads(filename.read_text(encoding="utf-8"))
        changed = 0
        for record in records:
            faqs = faqs_from_body(record["path"], record["body_html"], record["faqs"])
            changed += ContentPage.objects.filter(path=record["path"], faqs=record["faqs"]).update(faqs=faqs)
            record["faqs"] = faqs
            article = next((schema for schema in record["structured_data"] if schema.get("@type") in ("Article", "BlogPosting")), None)
            author = article.get("author") if article else None
            if isinstance(author, list):
                author = author[0] if author else None
            if isinstance(author, dict) and author.get("name"):
                ContentPage.objects.filter(path=record["path"], author=record["author"]).update(author=author["name"][:150])
                record["author"] = author["name"][:150]
        filename.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
        self.stdout.write(f"Content-grounded FAQs ready for {changed} imported pages; editorial edits preserved.")
