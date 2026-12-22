import asyncio
import os
from unittest.mock import AsyncMock, patch

from django.test import SimpleTestCase

from platform_core.embedded_worker import (
    integration_lifespan, process_embedded_event, run_embedded_worker,
)


class EmbeddedWorkerTests(SimpleTestCase):
    async def test_exam_feed_task_starts_and_stops_independently(self):
        started = asyncio.Event()
        stopped = asyncio.Event()

        async def feed_worker():
            started.set()
            try:
                await asyncio.Event().wait()
            finally:
                stopped.set()

        with patch.dict(os.environ, {"RUN_EMBEDDED_WORKER": "false", "EXAM_FEED_SYNC_ENABLED": "true"}):
            with patch("platform_core.embedded_worker.run_exam_feed_worker", feed_worker):
                async with integration_lifespan(None):
                    await asyncio.wait_for(started.wait(), timeout=2)
                self.assertTrue(stopped.is_set())

    def test_database_connections_are_released_on_provider_errors(self):
        with patch("platform_core.embedded_worker.close_old_connections") as close:
            with patch("platform_core.embedded_worker.process_next_event", side_effect=RuntimeError):
                with self.assertRaises(RuntimeError):
                    process_embedded_event()
        self.assertEqual(close.call_count, 2)

    async def test_external_worker_mode_does_not_start_another_worker(self):
        with patch.dict(os.environ, {"RUN_EMBEDDED_WORKER": "false"}):
            with patch("platform_core.embedded_worker.run_embedded_worker") as worker:
                async with integration_lifespan(None):
                    await asyncio.sleep(0)
                worker.assert_not_called()

    async def test_embedded_worker_stops_when_the_api_shuts_down(self):
        started = asyncio.Event()
        stopped = asyncio.Event()

        async def worker():
            started.set()
            try:
                await asyncio.Event().wait()
            finally:
                stopped.set()

        with patch.dict(os.environ, {"RUN_EMBEDDED_WORKER": "true"}):
            with patch("platform_core.embedded_worker.run_embedded_worker", worker):
                async with integration_lifespan(None):
                    await asyncio.wait_for(started.wait(), timeout=2)
                self.assertTrue(stopped.is_set())

    async def test_queue_database_failure_does_not_kill_processing_loop(self):
        operation = AsyncMock(side_effect=[RuntimeError("not logged"), False])
        with patch("platform_core.embedded_worker.sync_to_async", return_value=operation):
            with patch("platform_core.embedded_worker.asyncio.sleep", new=AsyncMock(side_effect=[None, asyncio.CancelledError])):
                with self.assertLogs("platform_core.embedded_worker", level="WARNING") as logs:
                    with self.assertRaises(asyncio.CancelledError):
                        await run_embedded_worker()
        self.assertEqual(operation.await_count, 2)
        self.assertNotIn("not logged", " ".join(logs.output))
