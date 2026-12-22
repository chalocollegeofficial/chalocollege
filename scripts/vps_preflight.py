"""Read-only VPS inventory. Does not print service environments or credentials."""
import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess


def command(args):
    result = subprocess.run(args, text=True, capture_output=True, timeout=30)
    return {"exit_code": result.returncode, "output": result.stdout.strip(), "error": result.stderr.strip()[:500]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web-port", type=int, default=3200)
    parser.add_argument("--api-port", type=int, default=8200)
    args = parser.parse_args()
    result = {"hostname": socket.gethostname(), "cpus": os.cpu_count(), "disk": dict(zip(("total", "used", "free"), shutil.disk_usage("/")))}
    for name, invocation in {
        "memory": ["free", "-m"], "listeners": ["ss", "-lntp"],
        "web_services": ["systemctl", "is-active", "nginx", "apache2", "caddy"],
        "database_services": ["systemctl", "is-active", "postgresql", "mysql", "mariadb"],
    }.items():
        result[name] = command(invocation)
    ports = {}
    for port in (args.web_port, args.api_port):
        if not 1024 <= port <= 65535:
            raise ValueError("App ports must be unprivileged ports.")
        with socket.socket() as probe:
            try:
                probe.bind(("127.0.0.1", port))
                ports[str(port)] = "available"
            except OSError:
                ports[str(port)] = "occupied"
    result["proposed_loopback_ports"] = ports
    if shutil.which("docker"):
        result["containers"] = command(["docker", "ps", "-a", "--format", "{{.Names}} | {{.Image}} | {{.Ports}} | {{.Label \"com.docker.compose.project\"}}"])
        result["compose_version"] = command(["docker", "compose", "version"])
        result["aaocollege_existing_containers"] = command(["docker", "ps", "-a", "--filter", "label=com.docker.compose.project=aaocollege", "--format", "{{.Names}}"])
    else:
        result["docker"] = "not installed; installation requires an explicit server impact review"
    nginx = Path("/etc/nginx/sites-enabled")
    if nginx.is_dir():
        result["nginx_enabled_sites"] = [{"name": path.name, "target": str(path.resolve())} for path in nginx.iterdir()]
        if shutil.which("nginx"):
            config = command(["nginx", "-T"])
            result["nginx_hosts"] = [line.strip() for line in config["output"].splitlines() if line.lstrip().startswith(("server_name ", "listen ", "# configuration file "))]
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
