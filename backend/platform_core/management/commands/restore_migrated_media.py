from django.core.management.base import BaseCommand

from platform_core.legacy_migration import SOURCE, rewrite_pages
from platform_core.models import LegacySnapshot


class Command(BaseCommand):
    help = "Keep restored legacy fixtures on PostgreSQL media after a completed migration."

    def handle(self, *args, **options):
        if LegacySnapshot.objects.filter(pk=SOURCE, completed_at__isnull=False).exists():
            updated = rewrite_pages()
            self.stdout.write(f"PostgreSQL media references restored on {updated} pages.")
