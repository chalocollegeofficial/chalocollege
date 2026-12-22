from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event, local
from unittest.mock import patch

from django.core.cache import cache
from django.test import SimpleTestCase

from platform_core.national_directory import CACHE_KEY, directory_rows


class PublicQueryConcurrencyTests(SimpleTestCase):
    def test_simultaneous_cache_misses_build_one_directory_snapshot(self):
        cache.clear()
        self.addCleanup(cache.clear)
        initial_misses = Barrier(4)
        thread_state = local()
        started = Event()
        release = Event()
        real_get = cache.get
        expected = [{'path': '/example-university'}]

        def simultaneous_miss(key, *args, **kwargs):
            result = real_get(key, *args, **kwargs)
            if key == CACHE_KEY and not getattr(thread_state, 'checked', False):
                thread_state.checked = True
                initial_misses.wait(timeout=5)
            return result

        def build_snapshot():
            started.set()
            if not release.wait(timeout=5):
                raise AssertionError('Snapshot builder was not released.')
            return expected

        with patch('platform_core.national_directory.cache.get', side_effect=simultaneous_miss), \
             patch('platform_core.national_directory._load_directory_rows', side_effect=build_snapshot) as build, \
             ThreadPoolExecutor(max_workers=4) as executor:
            futures = [executor.submit(directory_rows) for _ in range(4)]
            try:
                self.assertTrue(started.wait(timeout=5))
            finally:
                release.set()
            self.assertEqual([future.result(timeout=5) for future in futures], [expected] * 4)
        self.assertEqual(build.call_count, 1)
