import json
from pathlib import Path
from django.core.management.base import BaseCommand
from platform_core.national_directory import import_directory

class Command(BaseCommand):
    help='Import sourced public facts once, preserving subsequent CMS edits and all private records.'
    def add_arguments(self,parser):
        parser.add_argument('--fixture',type=Path,required=True)
        parser.add_argument('--aliases',type=Path)
        parser.add_argument('--official-updates',type=Path)
        parser.add_argument('--corrections',type=Path)
    def handle(self,*args,**options):
        read=lambda key:json.loads(options[key].read_text(encoding='utf-8')) if options[key] else {}
        result=import_directory(json.loads(options['fixture'].read_text(encoding='utf-8')),read('aliases'),read('official_updates'),read('corrections'))
        self.stdout.write(json.dumps(result))
