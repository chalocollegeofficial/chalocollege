from django.core.management.base import BaseCommand
from platform_core.discovery import sync_discovery_pages


class Command(BaseCommand):
    help = "Create source-linked discovery guides and update managed exam notices, preserving editorial edits."

    def handle(self, *args, **options):
        sync_discovery_pages()
        self.stdout.write("Official-source discovery guides synchronized.")
