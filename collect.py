"""Write local Linux utilization without reading process names or addresses."""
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


def measure(before, after, history):
    elapsed, total, idle, rx, tx = (b-a for a, b in zip(before, after))
    mem = {line.split(':')[0]: int(line.split()[1])
           for line in Path('/proc/meminfo').read_text().splitlines()}
    disk = shutil.disk_usage('/')
    rates = dict(rx=round(max(rx, 0)/elapsed), tx=round(max(tx, 0)/elapsed))
    history.append(rates)
    used = round(100 * disk.used / disk.total, 2)
    host = dict(status='running', ram=round(100*(1-mem['MemAvailable']/mem['MemTotal']), 2),
                disk=used, uptime=int(float(Path('/proc/uptime').read_text().split()[0])), **rates)
    if total > 0:
        host['cpu'] = round(100*(1-idle/total), 2)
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


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--once', action='store_true', help='Write a single sample and exit')
    try:
        run(parser.parse_args().once)
    except KeyboardInterrupt:
        pass
