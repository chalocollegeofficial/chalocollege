import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("indexnow", Path(__file__).resolve().parents[1] / "submit_indexnow.py")
indexnow = importlib.util.module_from_spec(spec)
spec.loader.exec_module(indexnow)
KEY = "a" * 32


class IndexNowTests(unittest.TestCase):
    def test_public_urls_reject_private_routes_query_aliases_and_other_hosts(self):
        for path in ["//evil.test", "/dashboard", "/%64ashboard/staff", "/api/leads", "/login", "/data-admin/users", "/downloads/app.exe", "/blog?draft=1", "/a/../login", "/a%0ab"]:
            with self.assertRaises(ValueError, msg=path):
                indexnow.public_url(path)
        self.assertEqual(indexnow.public_url("/colleges/example"), indexnow.SITE + "/colleges/example")

    def test_pagination_reads_all_batches_and_rejects_cursor_loops(self):
        row = {"path": "/courses/a", "heading": "A", "title": "A", "description": "A", "last_modified": None}
        responses = [(200, json.dumps({"pages": [row], "next_cursor": "/courses/a"}).encode()),
                     (200, json.dumps({"pages": [dict(row, path="/courses/b")], "next_cursor": None}).encode())]
        with patch.object(indexnow, "request_bytes", side_effect=responses):
            self.assertEqual(len(indexnow.publication_snapshot()), 2)
        with patch.object(indexnow, "request_bytes", return_value=responses[0]):
            with self.assertRaises(ValueError):
                indexnow.publication_snapshot()

    def test_first_submission_and_repeat_noop_and_removed_urls(self):
        with tempfile.TemporaryDirectory() as folder:
            state = Path(folder) / "state.json"
            current = {indexnow.SITE + "/": "one", indexnow.SITE + "/courses/test": "two"}
            with patch.object(indexnow, "publication_snapshot", return_value=current), patch.object(indexnow, "request_bytes", side_effect=[(200, KEY.encode()), (202, b"")]) as network:
                receipt = indexnow.notify({"key": KEY}, state)
                self.assertEqual(receipt["submitted"], 2)
                self.assertTrue(receipt["verification_pending"])
                payload = json.loads(network.call_args_list[-1].args[0].data)
                self.assertEqual(set(payload["urlList"]), set(current))
            with patch.object(indexnow, "publication_snapshot", return_value=current), patch.object(indexnow, "request_bytes") as network:
                self.assertEqual(indexnow.notify({"key": KEY}, state)["submitted"], 0)
                network.assert_not_called()
            with patch.object(indexnow, "publication_snapshot", return_value={indexnow.SITE + "/": "one"}), patch.object(indexnow, "request_bytes", side_effect=[(200, KEY.encode()), (200, b"")]) as network:
                self.assertEqual(indexnow.notify({"key": KEY}, state)["removed"], 1)
                self.assertEqual(json.loads(network.call_args_list[-1].args[0].data)["urlList"], [indexnow.SITE + "/courses/test"])

    def test_feed_content_changes_notify_but_source_check_refreshes_do_not(self):
        original = {"notices": [{"headline": "Applications open", "checkedAt": "yesterday", "expiresAt": "later"}]}
        refreshed = {"notices": [{"headline": "Applications open", "checkedAt": "today", "expiresAt": "tomorrow"}]}
        row = {"path": "/exams/jee-main", "kind": "exam", "heading": "JEE Main", "last_modified": None}
        def snapshot(content):
            responses = [(200, json.dumps({"pages": [row], "next_cursor": None}).encode()),
                         (200, json.dumps({"discovery_data": content}).encode())]
            with patch.object(indexnow, "request_bytes", side_effect=responses):
                return indexnow.publication_snapshot()
        initial = snapshot(original)
        self.assertEqual(initial, snapshot(refreshed))
        refreshed["notices"][0]["headline"] = "Applications extended"
        self.assertNotEqual(initial, snapshot(refreshed))

    def test_large_catalog_is_submitted_in_protocol_sized_batches(self):
        with tempfile.TemporaryDirectory() as folder:
            current = {indexnow.SITE + f"/courses/course-{number}": str(number) for number in range(10001)}
            with patch.object(indexnow, "publication_snapshot", return_value=current), patch.object(indexnow, "request_bytes", side_effect=[(200, KEY.encode()), (200, b""), (200, b"")]) as network:
                report = indexnow.notify({"key": KEY}, Path(folder) / "state.json")
                self.assertEqual(report["submitted"], 10001)
                self.assertEqual([len(json.loads(call.args[0].data)["urlList"]) for call in network.call_args_list[1:]], [10000, 1])

    def test_failed_fetch_or_notification_and_dry_run_preserve_state(self):
        with tempfile.TemporaryDirectory() as folder:
            state = Path(folder) / "state.json"
            original = json.dumps({"pages": {indexnow.SITE + "/": "old"}})
            state.write_text(original, encoding="utf-8")
            with patch.object(indexnow, "publication_snapshot", side_effect=RuntimeError("API unavailable")):
                with self.assertRaises(RuntimeError):
                    indexnow.notify({"key": KEY}, state)
            self.assertEqual(state.read_text(), original)
            with patch.object(indexnow, "publication_snapshot", return_value={indexnow.SITE + "/": "new"}), patch.object(indexnow, "request_bytes", side_effect=[(200, KEY.encode()), (429, b"")]):
                with self.assertRaises(RuntimeError):
                    indexnow.notify({"key": KEY}, state)
            self.assertEqual(state.read_text(), original)
            with patch.object(indexnow, "publication_snapshot", return_value={}), patch.object(indexnow, "request_bytes") as network:
                indexnow.notify({"key": KEY}, state, dry_run=True)
                network.assert_not_called()
            self.assertEqual(state.read_text(), original)


if __name__ == "__main__":
    unittest.main()
