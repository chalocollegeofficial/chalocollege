import json

from django.core.management.base import BaseCommand
from django.db import transaction

from platform_core.national_directory import sync_directory_pages
from platform_core.search_landings import sync_search_landings


class Command(BaseCommand):
    help = 'Improve generated directory descriptions and publish student search resources, preserving CMS edits.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true')

    @transaction.atomic
    def handle(self, *args, **options):
        sync_directory_pages()
        result = sync_search_landings()
        if options['dry_run']:
            transaction.set_rollback(True)
        self.stdout.write(json.dumps({'dry_run': options['dry_run'], **result}))
