"""Check operator-approved app links independently of the telemetry producer."""
from http.client import HTTPConnection, HTTPSConnection, HTTPException
from threading import Lock, Thread
from time import monotonic
from urllib.parse import urlsplit


def endpoint(value):
    url = urlsplit(value)
    if (url.scheme not in ('http', 'https') or not url.hostname or url.username is not None
            or url.query or url.fragment or '\\' in value or not value.isascii()
            or any(ord(c) <= 32 or ord(c) == 127 for c in value) or url.port == 0):
        raise ValueError('Health URLs must be plain HTTP(S) links without credentials, query or fragment')
    return url.scheme, url.hostname, url.port, url.path or '/'


def check(target):
    scheme, host, port, path = target
    connection = (HTTPSConnection if scheme == 'https' else HTTPConnection)(host, port, timeout=4)
    try:
        for method in ('HEAD', 'GET'):
            connection.request(method, path, headers={'User-Agent': 'HOME-OPS', 'Connection': 'close'})
            response = connection.getresponse()
            code = response.status
            response.close()
            connection.close()
            if code not in (405, 501):
                break
        status = 'reachable' if 200 <= code < 400 or code in (401, 403) else 'degraded'
        return dict(status=status, source='HTTP check', probe=f'{method} · HTTP {code}')
    except (OSError, HTTPException, ValueError):
        return dict(status='offline', source='HTTP check', probe='Connection failed')
    finally:
        connection.close()


class HealthChecks:
    def __init__(self, value):
        self.urls = {v.strip(): endpoint(v.strip()) for v in value.split(',') if v.strip()}
        if len(self.urls) > 32:
            raise ValueError('Configure up to 32 health URLs')
        self.targets = set(self.urls.values())
        self.lock = Lock()
        self.pending = set()
        self.results = {}

    def _run(self, target):
        try:
            result = check(target)
            with self.lock:
                self.results[target] = monotonic(), result
        finally:
            with self.lock:
                self.pending.discard(target)

    def merge(self, data, config, launcher):
        if not self.targets:
            return
        links = {a['id']: a.get('href') for g in config['groups'] for a in g['services']}
        for key, edit in launcher.get('edits', {}).items():
            if edit.get('custom') or key in links:
                links[key] = edit.get('href', links.get(key))
        apps = data.setdefault('apps', {})
        for key, link in links.items():
            if not link or key in apps or key in launcher.get('hidden', []):
                continue
            try:
                target = endpoint(link)
            except ValueError:
                continue
            if target not in self.targets:
                continue
            with self.lock:
                stamp, result = self.results.get(target, (float('-inf'), None))
                age = monotonic() - stamp
                if age >= 60 and target not in self.pending and len(self.pending) < 4:
                    self.pending.add(target)
                    Thread(target=self._run, args=(target,), daemon=True).start()
                apps[key] = result if age < 90 else {'status': 'loading'}
