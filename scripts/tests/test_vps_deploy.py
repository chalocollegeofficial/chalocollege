import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('aao_deploy', Path(__file__).resolve().parents[1] / 'deploy_vps.py')
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class DeploymentBoundaryTests(unittest.TestCase):
    def test_runtime_must_match_before_and_after_without_pinning_last_weeks_pid(self):
        before = {'postgresql@16-main.service': {'MainPID': '42'}}
        with patch.object(deploy, 'existing_site_runtime', return_value=before):
            deploy.verify_existing_runtime(before)
        with patch.object(deploy, 'existing_site_runtime', return_value={'postgresql@16-main.service': {'MainPID': '43'}}):
            with self.assertRaisesRegex(RuntimeError, 'changed during'):
                deploy.verify_existing_runtime(before)

    def test_unhealthy_existing_service_blocks_runtime_capture(self):
        with patch.object(deploy, 'output', return_value='ActiveState=inactive\nMainPID=0'):
            with self.assertRaisesRegex(RuntimeError, 'not healthy'):
                deploy.existing_site_runtime()

    def test_only_full_commit_and_checksum_headers_are_accepted(self):
        header = {'revision': 'a' * 40, 'sha256': 'b' * 64}
        self.assertEqual(deploy.read_header(io.BytesIO((json.dumps(header) + '\n').encode())), header)
        for value in [{**header, 'revision': '../../another-site'}, {**header, 'revision': 'a' * 7}, {**header, 'sha256': 'not-a-hash'}, {**header, 'command': 'restart nginx'}]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                deploy.read_header(io.BytesIO((json.dumps(value) + '\n').encode()))
        with self.assertRaises(ValueError):
            deploy.read_header(io.BytesIO(b'x' * 1025))

    def test_upload_checksums_and_exclusive_creation(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'source.tar'
            body = b'source archive'
            deploy.receive_archive(io.BytesIO(body), path, hashlib.sha256(body).hexdigest())
            self.assertEqual(path.read_bytes(), body)
            with self.assertRaises(FileExistsError):
                deploy.receive_archive(io.BytesIO(body), path, '0' * 64)
            with self.assertRaises(ValueError):
                deploy.receive_archive(io.BytesIO(body), Path(folder) / 'bad.tar', '0' * 64)

    def check_tar(self, names, kind=tarfile.REGTYPE):
        data = io.BytesIO()
        with tarfile.open(fileobj=data, mode='w') as archive:
            for name in names:
                entry = tarfile.TarInfo(name)
                entry.type = kind
                if kind in (tarfile.SYMTYPE, tarfile.LNKTYPE): entry.linkname = '/etc/passwd'
                archive.addfile(entry)
        data.seek(0)
        with tarfile.open(fileobj=data) as archive:
            return deploy.validated_members(archive)

    def test_archive_cannot_escape_release_or_ship_private_data(self):
        for path in ['../zennextverify/file', '/etc/nginx/nginx.conf', 'apps/../../escape', 'apps\\escape', '.env', 'apps/web/.env.production', '.local/key', '.git/config', 'node_modules/tool', 'a//b', './app.py']:
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.check_tar([path])
        for kind in [tarfile.SYMTYPE, tarfile.LNKTYPE, tarfile.CHRTYPE]:
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                self.check_tar(['apps/linked'], kind)
        with self.assertRaises(ValueError):
            self.check_tar(['apps/web/package.json', 'apps/web/package.json'])

    def test_public_source_and_env_template_are_valid(self):
        members = self.check_tar(['apps/web/package.json', 'backend/manage.py', '.env.example', 'compose.vps.yaml'])
        self.assertEqual(len(members), 4)

    def test_release_switch_preserves_every_other_environment_setting(self):
        before = 'SITE_HOST=aaocollege.com\nAAOCOLLEGE_RELEASE=old\nPOSTGRES_PASSWORD=example-test-value\n'
        after = deploy.environment_for_release(before, 'c' * 40)
        self.assertEqual(after.replace('c' * 40, 'old'), before)
        for value in ['SITE_HOST=aaocollege.com\n', 'AAOCOLLEGE_RELEASE=one\nAAOCOLLEGE_RELEASE=two\n']:
            with self.assertRaises(ValueError):
                deploy.environment_for_release(value, 'c' * 40)

    def test_failed_backend_health_restores_release_and_keeps_database_backup(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            previous = root / 'releases/previous'
            previous.mkdir(parents=True)
            for directory in ('shared', 'ops', 'backups'):
                (root / directory).mkdir()
            try:
                (root / 'current').symlink_to(previous, target_is_directory=True)
            except OSError as error:
                if os.name == 'nt' and getattr(error, 'winerror', None) == 1314:
                    self.skipTest('Windows symlink permission is unavailable; the Linux CI runner exercises rollback.')
                raise
            environment = 'SITE_HOST=aaocollege.com\nAAOCOLLEGE_RELEASE=previous\n'
            (root / 'shared/.env.production').write_text(environment)
            compose = b'name: aaocollege\nservices: {}\n'
            (root / 'shared/compose.vps.yaml').write_bytes(compose)
            archive_path = root / 'source.tar'
            with tarfile.open(archive_path, 'w') as archive:
                item = tarfile.TarInfo('compose.vps.yaml')
                item.size = len(compose)
                archive.addfile(item, io.BytesIO(compose))
            calls = []

            def run(args, **kwargs):
                calls.append(args)
                if 'pg_dump' in args:
                    kwargs['stdout'].write(b'isolated-test-database-backup')

            def output(args, **kwargs):
                if args[-3:] == ['ps', '-q', 'database']:
                    return 'existing-database-container'
                if args[-3:] == ['backend', 'python', '-']:
                    return json.dumps({'User': {'1': 'existing-account-fingerprint'}})
                raise AssertionError('Unexpected command during rollback test: ' + repr(args))

            with patch.object(deploy, 'ROOT', root), patch.object(deploy, 'existing_site_runtime', return_value={'original': 'runtime'}), patch.object(deploy, 'run', side_effect=run), patch.object(deploy, 'output', side_effect=output), patch.object(deploy, 'wait_url', side_effect=RuntimeError('backend unavailable')), patch.object(deploy.shutil, 'disk_usage') as usage, patch.object(deploy.subprocess, 'run'):
                usage.return_value.free = 20 * 1024**3
                with self.assertRaisesRegex(RuntimeError, 'backend unavailable'):
                    deploy.deploy(archive_path, 'd' * 40, 'e' * 64)
            self.assertEqual((root / 'current').resolve(), previous)
            self.assertEqual((root / 'shared/.env.production').read_text(), environment)
            self.assertEqual(len(list((root / 'backups').glob('*.dump'))), 1)
            self.assertTrue(any(args[-7:] == ['up', '-d', '--no-deps', '--no-build', 'backend', 'worker', 'web'] for args in calls))
            for args in calls:
                if args[:2] == ['docker', 'compose']:
                    self.assertEqual(args[args.index('-p') + 1], 'aaocollege')


if __name__ == '__main__':
    unittest.main()
