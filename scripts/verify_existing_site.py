#!/usr/bin/python3
"""Read-only checks for the pre-existing site; never edit its files or services."""
import hashlib
import json
from pathlib import Path
import subprocess
import urllib.request


def check_existing_site():
    baseline = json.loads(Path('/srv/aaocollege/preflight-backup/baseline.json').read_text())
    changed = [name for name, checksum in baseline['nginx_checksums'].items()
               if not Path(name).is_file() or hashlib.sha256(Path(name).read_bytes()).hexdigest() != checksum]
    service = dict(line.split('=', 1) for line in subprocess.check_output([
        'systemctl', 'show', 'postgresql@16-main.service', '--property=ActiveState,MainPID',
    ], text=True).splitlines() if '=' in line)
    pid = service.get('MainPID', '0')
    active = service.get('ActiveState') == 'active' and pid.isdigit() and int(pid) > 0
    expected_command = ['/usr/lib/postgresql/16/bin/postgres', '-D', '/var/lib/postgresql/16/main',
                        '-c', 'config_file=/etc/postgresql/16/main/postgresql.conf']
    command = Path('/proc/' + pid + '/cmdline').read_bytes().decode().rstrip('\0').split('\0') if active else []
    with urllib.request.urlopen('https://zennextverify.com', timeout=20) as response:
        status = response.status
    report = {'existing_nginx_config_files_changed': changed,
              'existing_postgresql_active': active and command == expected_command,
              'existing_website_status': status}
    print(json.dumps(report), flush=True)
    if changed or not report['existing_postgresql_active'] or status != 200:
        raise RuntimeError('Existing-site guard failed; stop and investigate before deployment.')
    return report


if __name__ == '__main__':
    check_existing_site()
