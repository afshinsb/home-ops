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


def report(server, token_file, once):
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
    for sample in samples(2 if once else 10):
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
    args = parser.parse_args()
    try:
        if args.server:
            report(args.server, args.token_file, args.once)
        elif args.token_file:
            parser.error('--token-file requires --server')
        else:
            run(args.once)
    except ValueError as error:
        parser.error(str(error))
    except KeyboardInterrupt:
        pass
