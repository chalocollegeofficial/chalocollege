#!/usr/bin/python3
"""Root-owned SSH receiver: deploy only the existing isolated Aao College project."""
import datetime
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request

ROOT = Path('/srv/aaocollege')
MAX_ARCHIVE = 200 * 1024 * 1024
MAX_EXTRACTED = 300 * 1024 * 1024
PRIVATE_PARTS = {'.git', '.local', '.venv', 'node_modules', 'artifacts'}


def read_header(stream):
    line = stream.readline(1025)
    if len(line) > 1024 or not line.endswith(b'\n'):
        raise ValueError('Invalid deployment header.')
    value = json.loads(line)
    if not isinstance(value, dict) or set(value) != {'revision', 'sha256'} or not re.fullmatch('[0-9a-f]{40}', str(value['revision'])) or not re.fullmatch('[0-9a-f]{64}', str(value['sha256'])):
        raise ValueError('Expected a full Git revision and an archive checksum.')
    return value


def receive_archive(stream, destination, expected):
    digest = hashlib.sha256()
    size = 0
    with destination.open('xb') as output:
        while chunk := stream.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_ARCHIVE:
                raise ValueError('Deployment archive exceeds the size limit.')
            digest.update(chunk)
            output.write(chunk)
    if digest.hexdigest() != expected:
        raise ValueError('Deployment archive checksum mismatch.')


def validated_members(archive):
    members = archive.getmembers()
    if not members or len(members) > 20000 or sum(item.size for item in members) > MAX_EXTRACTED:
        raise ValueError('Invalid deployment archive size or file count.')
    seen = set()
    for item in members:
        path = PurePosixPath(item.name)
        if (path.is_absolute() or '..' in path.parts or '\\' in item.name or not path.parts
                or path.as_posix() != item.name.rstrip('/')
                or item.name in seen or not (item.isfile() or item.isdir())
                or any(part in PRIVATE_PARTS for part in path.parts)
                or any(part.startswith('.env') and part != '.env.example' for part in path.parts)
                or '.aaocollege-source.sha256' in path.parts):
            raise ValueError('Unsafe or private path in deployment archive.')
        seen.add(item.name)
    return members


def run(args, **kwargs):
    return subprocess.run(args, check=True, **kwargs)


def output(args, **kwargs):
    return subprocess.check_output(args, text=True, **kwargs).strip()


def existing_site_runtime():
    """Capture the unrelated site's actual state before each operation."""
    result = {}
    for unit in ('nginx.service', 'postgresql@16-main.service'):
        state = dict(line.split('=', 1) for line in output([
            'systemctl', 'show', unit,
            '--property=Id,ActiveState,MainPID,ActiveEnterTimestamp',
        ]).splitlines() if '=' in line)
        if state.get('ActiveState') != 'active' or not state.get('MainPID', '0').isdigit() or int(state.get('MainPID', '0')) <= 0:
            raise RuntimeError('An existing-site service is not healthy: ' + unit)
        result[unit] = state
    result['postgres_config_sha256'] = {
        str(path): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in (Path('/etc/postgresql/16/main/postgresql.conf'), Path('/etc/postgresql/16/main/pg_hba.conf'))
    }
    return result


def verify_existing_runtime(before):
    if existing_site_runtime() != before:
        raise RuntimeError('An existing-site process or PostgreSQL configuration changed during this operation.')


def environment_for_release(text, revision):
    if len(re.findall(r'^AAOCOLLEGE_RELEASE=', text, flags=re.M)) != 1:
        raise ValueError('Expected one existing release setting.')
    return re.sub(r'^AAOCOLLEGE_RELEASE=.*$', 'AAOCOLLEGE_RELEASE=' + revision, text, flags=re.M)


def write_private(path, value):
    with tempfile.NamedTemporaryFile(mode='w', dir=path.parent, delete=False) as handle:
        handle.write(value)
        staged = Path(handle.name)
    staged.chmod(0o600)
    staged.replace(path)


def wait_url(url, expected=''):
    for _ in range(90):
        try:
            with urllib.request.urlopen(url, timeout=8) as response:
                if response.status == 200 and expected in response.read().decode('utf-8', errors='replace'):
                    return
        except Exception:
            pass
        time.sleep(2)
    raise RuntimeError('Aao College health check did not pass: ' + url)


INTEGRITY = r'''
import os,json,hashlib
os.environ.setdefault('DJANGO_SETTINGS_MODULE','config.settings')
import django
django.setup()
from django.apps import apps
from django.conf import settings
assert settings.DATABASES['default']['NAME']=='aaocollege'
result={}
for model in apps.get_app_config('platform_core').get_models():
    if model.__name__ in ('ContentPage','PageRedirect','ExamFeedState'): continue
    ignored={'updated_at','last_login'}
    if model.__name__=='LegacySnapshot': ignored.add('rewritten_at')
    columns=[f.attname for f in model._meta.concrete_fields if f.name not in ignored and f.get_internal_type()!='BinaryField']
    result[model.__name__]={str(row[model._meta.pk.attname]):hashlib.sha256(json.dumps(row,sort_keys=True,default=str).encode()).hexdigest() for row in model.objects.values(*columns).iterator()}
print(json.dumps(result,sort_keys=True))
'''


def deploy(archive_path, revision, checksum):
    releases = ROOT / 'releases'
    previous = (ROOT / 'current').resolve(strict=True)
    if previous.parent != releases or previous.is_symlink():
        raise ValueError('Unexpected current Aao College release.')
    shared = ROOT / 'shared'
    env = shared / '.env.production'
    compose_file = shared / 'compose.vps.yaml'
    guard = ROOT / 'ops/verify-existing.py'
    before_env = env.read_text()
    if not re.search(r'^SITE_HOST=aaocollege\.com$', before_env, re.M):
        raise ValueError('The deployment is not configured for aaocollege.com.')
    run(['python3', str(guard)])
    existing_runtime = existing_site_runtime()
    if previous.name == revision:
        wait_url('https://aaocollege.com/sitemap.xml', '<sitemapindex ')
        return {'revision': revision, 'status': 'already deployed'}
    if shutil.disk_usage(ROOT).free < 10 * 1024**3:
        raise RuntimeError('Insufficient space for a safe Aao College release and backup.')
    release = releases / revision
    if release.exists():
        if (release / '.aaocollege-source.sha256').read_text().strip() != checksum:
            raise ValueError('Existing staged release has a different checksum.')
    else:
        release.mkdir(mode=0o700)
        with tarfile.open(archive_path, 'r:') as archive:
            members = validated_members(archive)
            compose_member = next((item for item in members if item.name == 'compose.vps.yaml'), None)
            if compose_member is None or archive.extractfile(compose_member).read() != compose_file.read_bytes():
                raise ValueError('Automatic deployment cannot change the approved VPS Compose configuration.')
            archive.extractall(release, members=members, filter='data')
        (release / '.env.production').symlink_to(env)
        write_private(release / '.aaocollege-source.sha256', checksum)

    def compose(*args, project=release):
        return ['docker', 'compose', '--project-directory', str(project), '--env-file', str(env), '-f', str(compose_file), '-p', 'aaocollege', *args]

    run(compose('config', '--quiet'))
    database_id = output(compose('ps', '-q', 'database', project=previous))
    if not database_id:
        raise RuntimeError('The existing Aao College database is not running.')
    try:
        for kind in ('backend', 'web'):
            run(['docker', 'buildx', 'build', '--builder', 'aaocollege-builder', '--load', '-t', f'aaocollege-{kind}:{revision}', '-f', f'infra/{kind}.Dockerfile', '--progress=plain', '.'], cwd=release)
    finally:
        subprocess.run(['docker', 'buildx', 'stop', 'aaocollege-builder'], check=False)

    backup = ROOT / 'backups' / ('aaocollege-' + datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + revision[:12] + '.dump')
    with backup.open('xb') as handle:
        run(compose('exec', '-T', 'database', 'pg_dump', '-U', 'aaocollege', '-d', 'aaocollege', '--format=custom', project=previous), stdout=handle)
    if backup.stat().st_size == 0:
        raise RuntimeError('The Aao College database backup is empty.')
    with backup.open('rb') as handle:
        run(compose('exec', '-T', 'database', 'pg_restore', '--list', project=previous), stdin=handle, stdout=subprocess.DEVNULL)
    before = json.loads(output(compose('exec', '-T', 'backend', 'python', '-', project=previous), input=INTEGRITY))
    write_private(ROOT / 'ops' / f'integrity-before-{revision}.json', json.dumps(before))
    write_private(ROOT / 'ops' / f'environment-before-{revision}', before_env)

    def switch(target, environment):
        link = ROOT / ('current-next-' + revision)
        if link.exists() or link.is_symlink():
            raise ValueError('An unexpected release switch is already staged.')
        link.symlink_to(target, target_is_directory=True)
        try:
            write_private(env, environment)
            link.replace(ROOT / 'current')
        finally:
            if link.is_symlink():
                link.unlink()

    verify_existing_runtime(existing_runtime)
    try:
        run(compose('stop', 'worker', project=previous))
        switch(release, environment_for_release(before_env, revision))
        run(compose('up', '-d', '--no-deps', '--no-build', 'backend'))
        port = re.search(r'^AAOCOLLEGE_API_PORT=(\d+)$', before_env, re.M)
        wait_url('http://127.0.0.1:' + (port.group(1) if port else '8200') + '/health')
        after = json.loads(output(compose('exec', '-T', 'backend', 'python', '-'), input=INTEGRITY))
        if any(after.get(model, {}).get(key) != fingerprint for model, rows in before.items() for key, fingerprint in rows.items()):
            raise RuntimeError('An existing protected record changed; backup retained for investigation.')
        if output(compose('ps', '-q', 'database')) != database_id:
            raise RuntimeError('The Aao College database container changed unexpectedly.')
        run(compose('up', '-d', '--no-deps', '--no-build', 'worker', 'web'))
        for service, kind in [('backend', 'backend'), ('worker', 'backend'), ('web', 'web')]:
            container = output(compose('ps', '-q', service))
            if not container or output(['docker', 'inspect', '--format={{.Image}}', container]) != output(['docker', 'image', 'inspect', '--format={{.Id}}', f'aaocollege-{kind}:{revision}']):
                raise RuntimeError('Aao College is not running the requested image: ' + service)
        for path, marker in [('/', '<html'), ('/colleges', '<html'), ('/emi-calculator', '<html'), ('/exams/updates', '<html'), ('/sitemap.xml', '<sitemapindex '), ('/robots.txt', 'Sitemap: https://aaocollege.com/sitemap.xml')]:
            wait_url('https://aaocollege.com' + path, marker)
        run(['python3', str(guard)])
        verify_existing_runtime(existing_runtime)
    except Exception:
        switch(previous, before_env)
        run(compose('up', '-d', '--no-deps', '--no-build', 'backend', 'worker', 'web', project=previous))
        run(['python3', str(guard)])
        verify_existing_runtime(existing_runtime)
        raise
    notification = subprocess.run(['systemctl', 'start', 'aaocollege-indexnow.service'], check=False)
    receipt = {'revision': revision, 'previous_release': previous.name, 'status': 'deployed', 'backup': str(backup), 'database_container_preserved': True, 'existing_site_guard_passed': True, 'existing_site_runtime_preserved': True, 'indexnow_job_started': notification.returncode == 0}
    write_private(ROOT / 'ops' / f'deploy-{revision}.json', json.dumps(receipt, indent=2))
    return receipt


def main():
    import fcntl
    import signal
    if os.geteuid() != 0 or len(sys.argv) != 1:
        raise RuntimeError('Use the installed root-owned receiver without command arguments.')
    os.umask(0o077)
    with (ROOT / 'ops/deploy.lock').open('a') as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        def upload_timeout(_signum, _frame):
            raise TimeoutError('Deployment upload timed out.')
        signal.signal(signal.SIGALRM, upload_timeout)
        signal.alarm(300)
        archive_path = None
        try:
            header = read_header(sys.stdin.buffer)
            with tempfile.NamedTemporaryFile(dir=ROOT / 'incoming', suffix='.tar', delete=False) as handle:
                archive_path = Path(handle.name)
            # Only this uniquely reserved empty temporary file is removed.
            archive_path.unlink()
            receive_archive(sys.stdin.buffer, archive_path, header['sha256'])
            signal.alarm(0)
            print(json.dumps(deploy(archive_path, header['revision'], header['sha256'])), flush=True)
        finally:
            signal.alarm(0)
            if archive_path is not None and archive_path.exists():
                archive_path.unlink()


if __name__ == '__main__':
    main()
