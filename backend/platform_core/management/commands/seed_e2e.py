import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from platform_core.models import Lead, Role, Stage, User


class Command(BaseCommand):
    help = "Seed isolated browser-test accounts. Refuses normal or production databases."

    def handle(self, *args, **options):
        if not settings.DEBUG or os.getenv("E2E_TESTING") != "true" or "e2e-" not in str(settings.DATABASES["default"]["NAME"]):
            raise CommandError("Only available in an isolated E2E database.")
        for slug in ("admin", "staff", "seo", "developer"):
            user = User.objects.create_user(username=f"e2e-{slug}", password="E2E-isolated-db-Only-2026!", role=Role.objects.get(slug=slug), first_name=slug.title(), is_staff=slug == "admin", is_superuser=slug == "admin")
            if slug == "staff":
                Lead.objects.create(name="Assigned E2E Student", phone="9000000000", owner=user, stage=Stage.objects.first(), source="website")
        Lead.objects.create(name="Unassigned Private E2E Student", phone="9000000001", stage=Stage.objects.first(), source="google")
        self.stdout.write("Isolated E2E test data ready.")
