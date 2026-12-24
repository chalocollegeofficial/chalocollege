import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from platform_core.models import Lead, Role, Stage, User


class Command(BaseCommand):
    help = "Seed isolated browser-test accounts. Refuses normal or production databases."

    def handle(self, *args, **options):
        if not settings.DEBUG or os.getenv("E2E_TESTING") != "true" or "e2e-" not in str(settings.DATABASES["default"]["NAME"]):
            raise CommandError("Only available in an isolated E2E database.")
        for slug in ("admin", "staff", "seo", "developer", "digital_marketing"):
            user = User.objects.create_user(username=f"e2e-{slug}", email=f"e2e-{slug}@example.test", password="E2E-isolated-db-Only-2026!", role=Role.objects.get(slug=slug), first_name=slug.title(), is_staff=slug == "admin", is_superuser=slug == "admin")
            if slug == "staff":
                Lead.objects.create(name="Assigned E2E Student", phone="9000000000", owner=user, stage=Stage.objects.first(), source="website")
        Lead.objects.create(name="Unassigned Private E2E Student", phone="9000000001", stage=Stage.objects.first(), source="google")
        self.stdout.write("Isolated E2E test data ready.")
        from datetime import date, timedelta
        from django.utils import timezone
        from platform_core.exam_feeds import make_notice
        from platform_core.models import ExamFeedState
        now = timezone.now()
        year = now.year + 1
        notice = make_notice("jee-advanced", f"JEE (Advanced) {year} examination announcement", "https://jeeadv.ac.in/", now, published=now.date())
        notice["events"] = [{"label":"Examination date", "date":date(year,5,23).isoformat(), "source_url":"https://jeeadv.ac.in/"}]
        ExamFeedState.objects.create(key="jee-advanced", notices=[notice], synced_at=now)
