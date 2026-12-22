import json
from django.core.management.base import BaseCommand
from django.db import transaction
from django.core.cache import cache
from pathlib import Path
from platform_core.public_routes import sync_public_routes
from platform_core.models import ContentPage


class Command(BaseCommand):
    help = 'Assign stable friendly public URLs while retaining source IDs, original records and import paths.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true')
        parser.add_argument('--output', type=Path)

    def handle(self, *args, **options):
        with transaction.atomic():
            result = sync_public_routes()
            if options['output']:
                options['output'].parent.mkdir(parents=True, exist_ok=True)
                options['output'].write_text(json.dumps(list(ContentPage.objects.exclude(canonical_path=None).values('id', 'path', 'canonical_path', 'kind')), indent=2)+'\n', encoding='utf-8')
            if options['dry_run']:
                transaction.set_rollback(True)
                result['dry_run'] = True
        for key in ('aaocollege:public-routes:v1', 'aaocollege:directory:v1', 'aaocollege:institution-anchors:v1'):
            cache.delete(key)
        self.stdout.write(json.dumps(result, sort_keys=True))
