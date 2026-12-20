import time

from django.core.management.base import BaseCommand
from platform_core.integrations import process_next_event


class Command(BaseCommand):
    help = "Process persisted ad lead events, with retries. Run continuously as a separate worker."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true")

    def handle(self, *args, **options):
        processed = 0
        try:
            while True:
                found = process_next_event()
                processed += int(found)
                if options["once"] and not found:
                    self.stdout.write(f"Processed {processed} queued events")
                    break
                if not found:
                    time.sleep(2)
        except KeyboardInterrupt:
            self.stdout.write("Worker stopped")
