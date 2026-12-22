import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from platform_core.college_profiles import normalize_college_data
from platform_core.models import ContentPage


class Command(BaseCommand):
    help = "Restore structured public college profiles; preserve all existing profile edits."

    def add_arguments(self, parser):
        parser.add_argument("--fixture", type=Path, required=True)

    @transaction.atomic
    def handle(self, *args, **options):
        records = json.loads(options["fixture"].read_text(encoding="utf-8"))
        # Validate the entire import before writing any records.
        records = [(record["path"], normalize_college_data(record["college_data"])) for record in records]
        updated = preserved = 0
        for path, data in records:
            page = ContentPage.objects.filter(path=path, kind="college").first()
            if not page:
                raise CommandError(f"College page does not exist: {path}")
            if page.college_data:
                preserved += 1
                continue
            page.college_data = data
            page.save(update_fields=["college_data"])
            updated += 1
        self.stdout.write(f"College profiles restored: {updated}; existing profiles preserved: {preserved}.")
