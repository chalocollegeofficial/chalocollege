"""Best-effort queue processing while a free API instance is awake."""

import asyncio
import logging
from contextlib import asynccontextmanager, suppress
import os

from asgiref.sync import sync_to_async
from django.db import close_old_connections

from .integrations import process_next_event

logger = logging.getLogger(__name__)


def process_embedded_event():
    # Executor threads must release their Django database connections each pass.
    close_old_connections()
    try:
        return process_next_event()
    finally:
        close_old_connections()


async def run_embedded_worker():
    while True:
        processed = False
        try:
            processed = await sync_to_async(
                process_embedded_event, thread_sensitive=False
            )()
        except asyncio.CancelledError:
            raise
        except Exception:
            # Keep provider payloads and credentials out of platform logs.
            logger.warning("Embedded lead worker will retry after a processing failure.")
        await asyncio.sleep(0 if processed else 2)


@asynccontextmanager
async def integration_lifespan(app):
    worker = None
    if os.getenv("RUN_EMBEDDED_WORKER", "false").lower() == "true":
        worker = asyncio.create_task(run_embedded_worker(), name="lead-queue-worker")
    try:
        yield
    finally:
        if worker is not None:
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker
