import hashlib
import importlib.util
import io
import json
from pathlib import Path
import unittest
from unittest.mock import MagicMock, patch
from contextlib import redirect_stdout

spec = importlib.util.spec_from_file_location('existing_guard', Path(__file__).resolve().parents[1] / 'verify_existing_site.py')
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


class ExistingSiteGuardTests(unittest.TestCase):
    def check(self, *, pid='1548172', config=b'approved nginx', command=None):
        original = b'approved nginx'
        expected_command = command or '/usr/lib/postgresql/16/bin/postgres\0-D\0/var/lib/postgresql/16/main\0-c\0config_file=/etc/postgresql/16/main/postgresql.conf\0'
        baseline = {'nginx_checksums': {'/etc/nginx/sites-enabled/existing-site': hashlib.sha256(original).hexdigest()}}

        def fake_path(value):
            result = MagicMock()
            if value == '/srv/aaocollege/preflight-backup/baseline.json':
                result.read_text.return_value = json.dumps(baseline)
            elif value == '/etc/nginx/sites-enabled/existing-site':
                result.is_file.return_value = True
                result.read_bytes.return_value = config
            elif value == '/proc/' + pid + '/cmdline':
                result.read_bytes.return_value = expected_command.encode()
            else:
                raise AssertionError('Unexpected filesystem access: ' + str(value))
            return result

        response = MagicMock()
        response.__enter__.return_value.status = 200
        with patch.object(guard, 'Path', side_effect=fake_path), patch.object(guard.subprocess, 'check_output', return_value='ActiveState=active\nMainPID='+pid), patch.object(guard.urllib.request, 'urlopen', return_value=response), redirect_stdout(io.StringIO()):
            return guard.check_existing_site()

    def test_current_healthy_cluster_works_after_an_earlier_legitimate_restart(self):
        self.assertTrue(self.check(pid='42')['existing_postgresql_active'])
        self.assertTrue(self.check(pid='43')['existing_postgresql_active'])

    def test_original_nginx_baseline_is_still_enforced(self):
        with self.assertRaisesRegex(RuntimeError, 'guard failed'):
            self.check(config=b'changed existing-site configuration')

    def test_different_postgresql_data_directory_is_not_the_approved_cluster(self):
        with self.assertRaisesRegex(RuntimeError, 'guard failed'):
            self.check(command='/usr/lib/postgresql/16/bin/postgres\0-D\0/another/cluster\0')


if __name__ == '__main__':
    unittest.main()
