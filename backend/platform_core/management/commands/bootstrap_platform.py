import os

from django.core.management.base import BaseCommand
from platform_core.models import Role, Stage, User
from platform_core.permissions import DEFAULT_ROLES


class Command(BaseCommand):
    help = "Create the four roles, CRM stages, and an optional owner from environment variables. Existing permissions and passwords are preserved."

    def handle(self, *args, **options):
        for slug, capabilities in DEFAULT_ROLES.items():
            Role.objects.get_or_create(slug=slug, defaults={"name": "SEO" if slug == "seo" else slug.title(), "capabilities": capabilities})
        for position, name in enumerate(["New enquiry", "Contacted", "Counseling", "Application", "Admitted", "Closed"]):
            Stage.objects.get_or_create(name=name, defaults={"position": position, "won": name == "Admitted", "closed": name in ("Admitted", "Closed")})
        username, password = os.getenv("BOOTSTRAP_ADMIN_USERNAME", ""), os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
        if username and password and not User.objects.filter(username=username).exists():
            from django.contrib.auth.password_validation import validate_password
            validate_password(password)
            User.objects.create_superuser(username=username, password=password, role=Role.objects.get(slug="admin"))
            self.stdout.write("Owner account created from local environment configuration.")
        self.stdout.write("Four roles and CRM stages are ready.")
