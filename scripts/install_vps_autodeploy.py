#!/usr/bin/python3
"""One-time, explicit installation of the restricted Aao College CI receiver."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from deploy_vps import existing_site_runtime, verify_existing_runtime

ROOT = Path('/srv/aaocollege')
USER = 'aaocollege-ci'
HOME = Path('/home/aaocollege-ci')
RECEIVER = Path('/usr/local/lib/aaocollege/deploy_vps.py')


def main():
    import pwd
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--public-key', type=Path, required=True)
    parser.add_argument('--guard', type=Path, required=True, help='Existing, reviewed, read-only Zennext preservation guard')
    args = parser.parse_args()
    if os.geteuid() != 0:
        parser.error('Run this one-time installation as administrator on the existing VPS.')
    os.umask(0o077)
    current = (ROOT / 'current').resolve(strict=True)
    if current.parent != ROOT / 'releases':
        raise ValueError('The existing Aao College release was not found.')
    env = ROOT / 'shared/.env.production'
    if not re.search(r'^SITE_HOST=aaocollege\.com$', env.read_text(), re.M):
        raise ValueError('This is not the Aao College deployment.')
    key = args.public_key.read_text().strip()
    if not re.fullmatch(r'ssh-ed25519 [A-Za-z0-9+/=]+(?: [^\r\n]+)?', key):
        raise ValueError('Provide exactly one Ed25519 public key, not a private key.')
    subprocess.run(['ssh-keygen', '-l', '-f', str(args.public_key)], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(['python3', str(args.guard.resolve(strict=True))], check=True)
    existing_runtime = existing_site_runtime()
    try:
        user = pwd.getpwnam(USER)
    except KeyError:
        subprocess.run(['useradd', '--system', '--create-home', '--home-dir', str(HOME), '--shell', '/bin/sh', '--user-group', USER], check=True)
        user = pwd.getpwnam(USER)
    if Path(user.pw_dir) != HOME:
        raise ValueError('Existing CI account uses an unexpected home; refusing to change it.')
    ssh = HOME / '.ssh'
    ssh.mkdir(mode=0o700, exist_ok=True)
    authorized = ssh / 'authorized_keys'
    line = f'restrict,command="/usr/bin/sudo -n {RECEIVER}" {key}\n'
    if authorized.exists() and authorized.read_text() != line:
        raise ValueError('Existing CI authorized keys differ; inspect them before changing access.')
    RECEIVER.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
    permissions = RECEIVER.parent.stat()
    if permissions.st_uid != 0 or permissions.st_mode & 0o022:
        raise ValueError('The receiver directory must be owned by root and not writable by other accounts.')
    shutil.copyfile(Path(__file__).with_name('deploy_vps.py'), RECEIVER)
    RECEIVER.chmod(0o755)
    os.chown(RECEIVER, 0, 0)
    for directory in ('ops', 'incoming', 'backups'):
        (ROOT / directory).mkdir(mode=0o700, exist_ok=True)
    shutil.copyfile(current / 'compose.vps.yaml', ROOT / 'shared/compose.vps.yaml')
    (ROOT / 'shared/compose.vps.yaml').chmod(0o600)
    guard = ROOT / 'ops/verify-existing.py'
    if guard.exists() and guard.read_bytes() != args.guard.read_bytes():
        raise ValueError('Existing-site guard differs; refusing to replace the approved guard.')
    if args.guard.resolve() != guard.resolve():
        shutil.copyfile(args.guard, guard)
    guard.chmod(0o700)
    os.chown(guard, 0, 0)
    with tempfile.NamedTemporaryFile(mode='w', prefix='aaocollege-ci-', delete=False) as handle:
        # Empty argument list prevents running a different receiver command with sudo.
        handle.write(f'{USER} ALL=(root) NOPASSWD: {RECEIVER} ""\n')
        sudoers = Path(handle.name)
    try:
        subprocess.run(['visudo', '-cf', str(sudoers)], check=True)
        shutil.copyfile(sudoers, '/etc/sudoers.d/aaocollege-ci')
        Path('/etc/sudoers.d/aaocollege-ci').chmod(0o440)
        os.chown('/etc/sudoers.d/aaocollege-ci', 0, 0)
    finally:
        sudoers.unlink()
    authorized.write_text(line)
    authorized.chmod(0o600)
    for path in (HOME, ssh, authorized):
        os.chown(path, user.pw_uid, user.pw_gid)
    HOME.chmod(0o700)
    subprocess.run(['python3', str(guard)], check=True)
    verify_existing_runtime(existing_runtime)
    print(json.dumps({'ci_user': USER, 'receiver': str(RECEIVER), 'ssh_key_restricted_to_receiver': True, 'zennext_guard_verified': True, 'ssh_or_nginx_restart_required': False}))


if __name__ == '__main__':
    main()
