"""Report CPU, memory, disk, uptime and network rates without sending personal identifiers."""
import argparse
from collections import deque
from datetime import datetime, timezone
import json
from pathlib import Path
import shutil
from tempfile import NamedTemporaryFile
import time

OUTPUT = Path(__file__).resolve().parent / 'local' / 'telemetry.json'
PRODUCER = 'home-ops-linux'


def counters():
    with open('/proc/stat') as stream:
        cpu = list(map(int, stream.readline().split()[1:9]))
    rx = tx = 0
    for line in Path('/proc/net/dev').read_text().splitlines()[2:]:
        interface, values = line.split(':', 1)
        if interface.strip() != 'lo':
            fields = values.split()
            rx += int(fields[0])
            tx += int(fields[8])
    return time.monotonic(), sum(cpu), cpu[3] + cpu[4], rx, tx


def measure(before, after, history=None):
    elapsed, total, idle, rx, tx = (b-a for a, b in zip(before, after))
    mem = {}
    with open('/proc/meminfo') as stream:
        for line in stream:
            key, _, value = line.partition(':')
            if key in ('MemTotal', 'MemAvailable'):
                mem[key] = int(value.split()[0])
                if len(mem) == 2:
                    break
    disk = shutil.disk_usage('/')
    rates = dict(rx=round(max(rx, 0)/elapsed), tx=round(max(tx, 0)/elapsed))
    if history is not None:
        history.append(rates)
    used = round(100 * disk.used / disk.total, 2)
    host = dict(status='running', ram=round(100*(1-mem['MemAvailable']/mem['MemTotal']), 2),
                disk=used, uptime=int(float(Path('/proc/uptime').read_text().split()[0])), **rates)
    if total > 0:
        host['cpu'] = round(100*(1-idle/total), 2)
    if history is None:
        host.pop('status')
        return host
    return dict(producer=PRODUCER, collectedAt=datetime.now(timezone.utc).isoformat(),
                hosts={'local': host}, network=dict(history=list(history), **rates),
                storage=[dict(name='System', type='Filesystem', percent=used,
                              used=disk.used, free=disk.free)])


def write(data, path=OUTPUT):
    path.parent.mkdir(mode=0o700, exist_ok=True)
    if path.exists() and json.loads(path.read_bytes()).get('producer') != PRODUCER:
        raise SystemExit('Existing telemetry belongs to another source. Stopping.')
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(json.dumps(data).encode())
    Path(tmp.name).replace(path)


def run(once):
    history = deque(maxlen=60)
    before = counters()
    while True:
        time.sleep(2)
        after = counters()
        write(measure(before, after, history))
        if once:
            return
        before = after


def samples(interval):
    """Sample without enumerating devices, processes or network peers."""
    import sys
    if sys.platform.startswith('linux'):
        before = counters()
        while True:
            time.sleep(interval)
            after = counters()
            row = measure(before, after)
            before = after
            yield row
    else:
        try:
            import psutil
        except ImportError:
            raise SystemExit('Install psutil on macOS or Windows with python -m pip install psutil')
        before = psutil.net_io_counters()
        stamp = time.monotonic()
        while True:
            cpu = psutil.cpu_percent(interval=interval)
            after = psutil.net_io_counters()
            now = time.monotonic()
            elapsed = max(now-stamp, .001)
            row = dict(cpu=cpu, ram=psutil.virtual_memory().percent,
                       disk=psutil.disk_usage(Path.home().anchor).percent,
                       uptime=max(0, int(time.time()-psutil.boot_time())),
                       rx=max(0, round((after.bytes_recv-before.bytes_recv)/elapsed)),
                       tx=max(0, round((after.bytes_sent-before.bytes_sent)/elapsed)))
            before, stamp = after, now
            yield row


def destination(server):
    from urllib.parse import urlsplit
    url = urlsplit(server)
    if not (url.hostname and url.username is None and url.path in ('', '/') and
            not url.query and not url.fragment and url.port != 0 and
            (url.scheme == 'https' or (url.scheme == 'http' and
             url.hostname in ('localhost', '127.0.0.1', '::1')))):
        raise ValueError('Use an HTTPS origin or local loopback address.')
    return url


def send(url, token, sample):
    from http.client import HTTPConnection, HTTPSConnection
    client = HTTPSConnection if url.scheme == 'https' else HTTPConnection
    conn = client(url.hostname, url.port, timeout=6)
    try:
        conn.request('POST', '/api/agent', json.dumps(sample, allow_nan=False),
                     {'Content-Type':'application/json', 'Authorization':'Bearer '+token})
        reply = conn.getresponse()
        if reply.status in (401, 403):
            raise SystemExit('Agent rejected. Check the server and host key.')
        if reply.status != 200 or json.loads(reply.read(128)) != {'ok':True}:
            raise OSError('Sample not accepted')
    finally:
        conn.close()


# Opt-in discovery uses operator-owned inventory only, never a network probe.
WEB_SERVICES = {
    'jellyfin': ('Jellyfin',8096), 'plexmediaserver': ('Plex',32400),
    'sonarr': ('Sonarr',8989), 'radarr': ('Radarr',7878), 'prowlarr': ('Prowlarr',9696),
    'lidarr': ('Lidarr',8686), 'readarr': ('Readarr',8787), 'grafanaserver': ('Grafana',3000),
    'prometheus': ('Prometheus',9090), 'homeassistant': ('Home Assistant',8123),
    'embyserver': ('Emby',8096), 'syncthing': ('Syncthing',8384),
    'adguardhome': ('AdGuard Home',3000), 'bazarr': ('Bazarr',6767),
    'qbittorrentnox': ('qBittorrent',8080), 'seerr': ('Seerr',5055),
    'nginx': ('Nginx',80), 'apache2': ('Apache',80), 'httpd': ('Apache',80),
    'w3svc': ('IIS',80), 'gitea': ('Gitea',3000), 'caddy': ('Caddy',443)
}
WEB_PORTS = {p for _,p in WEB_SERVICES.values()} | {443,8081,8000,8088,9000,9443,8443,
    2283,5000,8089,8888,8082,3001,9091,9093,9001,19999,8083,8112,61208,3002,8920}


def service_names():
    import sys
    if sys.platform == 'win32':
        import psutil
        for service in psutil.win_service_iter():
            try:
                if service.status()=='running':
                    yield service.name()
            except psutil.Error:
                continue
    elif sys.platform.startswith('linux'):
        import subprocess
        listing=subprocess.check_output(['systemctl','list-units','--type=service','--state=running',
                                         '--no-legend','--no-pager','--plain'],text=True,timeout=6)
        for line in listing.splitlines():
            if line.strip():
                yield line.split()[0].split('@')[0].removesuffix('.service')


def docker_rows():
    import subprocess
    # Do not collect environment variables, commands, mounts or unrelated labels.
    fields = ['.Names','.Ports','(.Label "homeops.name")','(.Label "homeops.url")',
              '(.Label "homeops.hide")','(.Label "homepage.href")','(.Label "homepage.name")']
    template='['+','.join('{{json '+f+'}}' for f in fields)+']'
    listing=subprocess.check_output(['docker','ps','--format',template],text=True,timeout=8)
    return [json.loads(line) for line in listing.splitlines() if line]


def find_apps(origin, kinds):
    import re
    from urllib.parse import urlsplit
    host=urlsplit(origin)
    if (host.scheme not in ('http','https') or not host.hostname or host.username is not None
            or host.path not in ('','/') or host.port is not None or host.query or host.fragment):
        raise ValueError('Use an HTTP(S) web origin without a port or path.')
    apps={}
    def add(name,href,kind):
        if not href or not href.isascii() or not href.isprintable() or any(c in href for c in (' ', '?', '#', '\\')):
            return
        try:
            url=urlsplit(href)
            if url.scheme not in ('http','https') or not url.hostname or url.username is not None or url.port==0:
                return
        except ValueError:
            return
        if name.strip() and name.isprintable() and len(href)<=1024:
            apps.setdefault(href,dict(name=name.strip()[:60],href=href,kind=kind))
    def address(port,secure):
        scheme='https' if secure else host.scheme
        suffix='' if (scheme,port) in (('https',443),('http',80)) else ':'+str(port)
        return scheme+'://'+host.netloc+suffix+'/'
    if 'docker' in kinds:
        for container,ports,title,link,hidden,legacy,legacy_title in docker_rows():
            if hidden=='true':
                continue
            name=title or legacy_title or container
            if link or legacy:
                add(name,link or legacy,'docker')
                continue
            for mapping in ports.split(','):
                match=re.fullmatch(r'(.+):(\d+)->(\d+)/tcp',mapping.strip())
                if not match:
                    continue
                bind,public,private=match.groups()
                if bind not in ('0.0.0.0','[::]','::',host.hostname) or int(private) not in WEB_PORTS:
                    continue
                add(name,address(int(public),int(private) in (443,8443,9443,8920)),'docker')
    if 'system' in kinds:
        for name in service_names():
            service=WEB_SERVICES.get(re.sub('[^a-z0-9]','',name.lower()))
            if service:
                title,port=service
                add(title,address(port,port==443),'service')
    return sorted(apps.values(),key=lambda a:a['name'].casefold())[:96]


def publish_list(path, apps):
    path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    with NamedTemporaryFile(dir=path.parent,delete=False) as out:
        out.write(json.dumps(apps).encode())
    Path(out.name).replace(path)


def report(server, token_file, once, origin=None, kinds=()):
    import getpass
    import re
    import sys
    from http.client import HTTPException
    url = destination(server)
    token = token_file.read_text().strip() if token_file else getpass.getpass('Host key: ').strip()
    if not re.fullmatch(r'agent_[0-9a-f]{20}\.[a-zA-Z0-9_-]{43}', token):
        raise SystemExit('Invalid host key format.')
    connected = None
    delay = 0
    next_check, suggestions = 0, []
    for sample in samples(2 if once else 10):
        if kinds and time.monotonic() >= next_check:
            import subprocess
            try:
                suggestions = find_apps(origin, kinds)[:32]
            except (OSError, subprocess.SubprocessError, ValueError):
                suggestions = []
                print('Discovery unavailable. Check access to the selected inventory.',file=sys.stderr)
            next_check = time.monotonic()+120
        if kinds:
            sample['suggestions'] = suggestions
        try:
            send(url, token, sample)
        except (HTTPException, OSError, ValueError):
            if once:
                raise SystemExit('Could not deliver sample. Check the server and connection.')
            if connected is not False:
                print('Connection lost. Retrying automatically.', file=sys.stderr, flush=True)
            connected = False
            delay = min(50, 2*delay + 10)
            time.sleep(delay)
            continue
        delay = 0
        if not connected:
            print('Sample accepted.' if once else 'Connected. Reporting every 10 seconds.', flush=True)
        connected = True
        if once:
            return


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Local Linux collector or HOME OPS reporting agent')
    parser.add_argument('--once', action='store_true', help='Take a single sample and exit')
    parser.add_argument('--server', help='Report to the dashboard instead of writing a local file')
    parser.add_argument('--token-file', type=Path, help='Private file containing the host key')
    parser.add_argument('--discover',choices=['system','docker'],action='append',default=[])
    parser.add_argument('--web-origin',help='HTTP(S) address used in suggested links without a port')
    parser.add_argument('--inventory',type=Path,help='Write an atomic suggestion list and exit')
    args = parser.parse_args()
    if args.discover and (not args.web_origin or not (args.server or args.inventory)):
        parser.error('Discovery requires --web-origin and --server or --inventory')
    if args.inventory and (args.server or not args.discover):
        parser.error('Use --inventory with --discover only')
    try:
        if args.inventory:
            publish_list(args.inventory, find_apps(args.web_origin,args.discover))
        elif args.server:
            report(args.server, args.token_file, args.once, args.web_origin, args.discover)
        elif args.token_file:
            parser.error('--token-file requires --server')
        else:
            run(args.once)
    except ValueError as error:
        parser.error(str(error))
    except KeyboardInterrupt:
        pass
