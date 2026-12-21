import json
from pathlib import Path
from django.core.management.base import BaseCommand,CommandError
from platform_core.college_photos import import_photo_manifest

class Command(BaseCommand):
    help='Import reviewed official campus photographs into PostgreSQL; preserve all existing galleries.'
    def add_arguments(self,parser):
        parser.add_argument('--manifest',type=Path,required=True)
        parser.add_argument('--assets',type=Path,required=True)
        parser.add_argument('--dry-run',action='store_true')
    def handle(self,*args,**options):
        try:result=import_photo_manifest(json.loads(options['manifest'].read_text(encoding='utf-8')),options['assets'],options['dry_run'])
        except (OSError,ValueError,KeyError) as exc:raise CommandError(str(exc)) from exc
        self.stdout.write(json.dumps(result))
