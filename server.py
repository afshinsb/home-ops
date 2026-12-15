"""Local dashboard. No static directory or arbitrary file routes."""
import argparse
from http.cookies import SimpleCookie, CookieError
import sys
from src.access import Access, Denied, shareable
from src.integrations import Integrations
from src.vault import VaultError
from src.hosts import Hosts
import os
from src.health import HealthChecks
from src.profile_store import Profile, read_change, same_origin, photo_request
from datetime import datetime, timezone
from http.client import HTTPSConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import secrets
from threading import BoundedSemaphore, Lock
from time import monotonic
from urllib.parse import urlsplit, parse_qs, urlencode

VERSION = "1.6.1"
ROOT = Path(__file__).resolve().parent
PAGE = b"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="home-ops-mode" content="standalone"><meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b1019"><title>HOME OPS</title>
<link rel="icon" href="/mark.svg" type="image/svg+xml"><script src="/custom.js" defer></script></head>
<body style="margin:0;background:#0b1019;color:#e5ebf4;font-family:system-ui">
<noscript>Enable JavaScript to use HOME OPS.</noscript></body></html>"""
MARK = b"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">
<rect width="36" height="36" rx="8" fill="#141414"/>
<g fill="none" stroke="#edbd82" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
<path d="M4 16 18 4l14 12v14H4z"/><path d="M11 18h14M11 24h14" stroke-dasharray="1 5 9"/>
</g></svg>"""


# Only the stable public release tag is needed. Never forward client headers.
_release_lock = Lock()
_release_cache = (0, None)


def release_status(force=False):
    global _release_cache
    with _release_lock:
        until, result = _release_cache
        if monotonic() < until and (not force or monotonic() < result['retryAt']):
            return {k:v for k,v in result.items() if k != 'retryAt'}
        try:
            result = latest_release()
        except (ValueError, OSError, HTTPException):
            result = {'unavailable': True}
        ttl = 60 if result.get('unavailable') else 120
        result['checkedAt'] = datetime.now(timezone.utc).isoformat()
        _release_cache = monotonic() + ttl, dict(result, retryAt=monotonic()+15 if force else 0)
        return result


def latest_release():
    info = read_json(HTTPSConnection('api.github.com', timeout=4),
                     '/repos/afshinsb/home-ops/releases/latest',
                     {'User-Agent': 'HOME-OPS', 'Accept': 'application/vnd.github+json'})
    tag = info.get('tag_name') if isinstance(info, dict) else None
    if not isinstance(tag, str) or not re.fullmatch(r'v[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}', tag):
        raise ValueError('Missing stable version')
    return {'latest': tag, 'newer': tuple(map(int, tag[1:].split('.'))) >
            tuple(map(int, VERSION.split('.')))}


def read_json(connection, path, headers=None):
    try:
        connection.request("GET", path, headers=headers or {})
        response = connection.getresponse()
        if response.status == 200:
            return json.load(response)
    finally:
        connection.close()


# The dashboard accepts no remote URL from the browser. Only these two photo hosts
# receive requests, with no dashboard cookies, referer or client headers.
photo_slots = BoundedSemaphore(4)


def random_photo(previous, preferred=None):
    if not photo_slots.acquire(timeout=1):
        raise OSError('Busy')
    try:
        for _ in range(3):
            origin = HTTPSConnection("picsum.photos", timeout=5)
            try:
                fixed = re.fullmatch('[0-9]{1,6}', preferred or '')
                path = ('/id/' + preferred + '/2560/1440' if fixed else
                        '/2560/1440?random=' + secrets.token_hex(12))
                origin.request("GET", path)
                response = origin.getresponse()
                target = urlsplit(response.getheader("Location", ""))
                match = re.fullmatch(r"/id/(\d{1,6})/2560/1440[.]jpg", target.path)
                if (response.status not in (301, 302, 307, 308) or target.scheme != "https"
                        or target.netloc != "fastly.picsum.photos" or not match):
                    raise ValueError('Unexpected provider response')
                photo_id = match[1]
                if photo_id == previous:
                    continue
            finally:
                origin.close()
            cdn = HTTPSConnection("fastly.picsum.photos", timeout=8)
            try:
                cdn.request("GET", target.path + '?' + target.query)
                response = cdn.getresponse()
                if response.status != 200 or response.getheader('Content-Type') != 'image/jpeg':
                    raise ValueError('Image unavailable')
                limit = 8 * 1024 * 1024
                body = response.read(limit + 1)
                if len(body) > limit or not body.startswith(b'\xff\xd8') or not body.endswith(b'\xff\xd9'):
                    raise ValueError('Invalid JPEG')
                return photo_id, body
            finally:
                cdn.close()
        raise ValueError('No new photo')
    finally:
        photo_slots.release()


# Restrict requests to the two public weather endpoints. Cache only in memory.
weather_cache = {}
weather_lock = Lock()
weather_slots = BoundedSemaphore(6)


def weather(query):
    params = parse_qs(query, max_num_fields=3)
    if "q" in params:
        term = params["q"][0].strip()
        if not 2 <= len(term) <= 80:
            raise ValueError()
        host = 'geocoding-api.open-meteo.com'
        path = '/v1/search?' + urlencode(dict(name=term, count=6, language="en"))
        ttl = 3600
    else:
        lat, lon = float(params['lat'][0]), float(params['lon'][0])
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError()
        host = 'api.open-meteo.com'
        path = '/v1/forecast?' + urlencode(dict(
            latitude=round(lat, 3), longitude=round(lon, 3), timezone='auto', forecast_days=5,
            current='temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m',
            hourly='temperature_2m,weather_code,is_day,precipitation_probability',
            daily='weather_code,temperature_2m_min,temperature_2m_max,sunrise,sunset,precipitation_probability_max'))
        ttl = 600
    with weather_lock:
        cached = weather_cache.get(path)
        if cached and cached[0] > monotonic():
            return cached[1]
    if not weather_slots.acquire(blocking=False):
        return None
    try:
        data = read_json(HTTPSConnection(host, timeout=6), path)
        if not isinstance(data, dict) or data.get("error"):
            return None
        if "q" in params:
            data = {'places': [dict(name=r['name'], region=r.get('admin1', ''),
                     country=r.get('country_code', ''), lat=r['latitude'], lon=r['longitude'])
                     for r in data.get('results', [])]}
        with weather_lock:
            if len(weather_cache) >= 96:
                weather_cache.pop(next(iter(weather_cache)))
            weather_cache[path] = (monotonic()+ttl, data)
        return data
    finally:
        weather_slots.release()


def studio(previous):
    """Small, offline backgrounds drawn from curves and a local palette."""
    palettes = [
        ('11172c', '536d95', 'ffc886', '373d63', '222e48', '101a31'),
        ('183b44', '639493', 'ffdb99', '407572', '205454', '102b38'),
        ('342453', '9578ac', 'ffae91', '694c81', '392d60', '191936'),
    ]
    idx = (int(previous)+1) % len(palettes) if re.fullmatch('[0-9]{1,6}', previous or '') else 0
    sky, mid, light, far, near, floor = palettes[idx]
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
    <defs>
      <radialGradient id="sky" cx=".75" cy=".48" r=".76">
        <stop stop-color="#{light}"/><stop offset=".44" stop-color="#{mid}"/><stop offset="1" stop-color="#{sky}"/>
      </radialGradient>
      <linearGradient id="dune" x2="0" y2="1"><stop stop-color="#{far}"/><stop offset="1" stop-color="#{floor}"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#sky)"/>
    <circle cx="1430" cy="410" r="78" fill="#fff0cd" opacity=".91"/>
    <path fill="#{far}" opacity=".68" d="M0 550Q400 240 860 490T1920 380V1080H0Z"/>
    <path fill="url(#dune)" d="M0 430C620 350 870 990 1920 455V1080H0Z"/>
    <path fill="#{near}" d="M0 810C490 970 1150 430 1920 640V1080H0Z"/>
    <path fill="#{floor}" d="M0 620Q754 1150 1920 723V1080H0Z"/>
    </svg>"""
    return str(idx), svg.encode()


def read_file(path):
    with path.open('rb') as file:
        raw = file.read(1_048_577)
    if len(raw) > 1_048_576:
        raise ValueError('Input exceeds 1 MiB')
    data = json.loads(raw)
    json.dumps(data, allow_nan=False)
    return data


def catalog(path):
    data = read_file(path)
    result = {'hosts': [], 'groups': []}
    for host in data.get('hosts', []):
        if not re.fullmatch('[a-zA-Z0-9_-]{1,48}', host['id']):
            raise ValueError('Use simple host IDs')
        result['hosts'].append({k: str(host.get(k, '')) for k in
                                ('id','name','description','icon','role')})
    for group in data['groups']:
        if group['category'] not in ('media','storage','admin','tools'):
            raise ValueError('Unknown category')
        apps = []
        for item in group['services']:
            if not re.fullmatch('[a-zA-Z0-9_-]{1,48}', item['id']):
                raise ValueError('Use simple app IDs')
            link = item.get('href')
            if link:
                url = urlsplit(link)
                if url.scheme not in ('https','http') or not url.hostname or url.username is not None:
                    raise ValueError('Expected a credential-free HTTP(S) link')
            apps.append(dict(id=item['id'], name=item['name'], icon=item.get('icon','grid'),
                             href=link, description=item.get('description','')))
        result['groups'].append(dict(category=group['category'], services=apps))
    for rows in (result['hosts'], [s for g in result['groups'] for s in g['services']]):
        if len({r['id'] for r in rows}) != len(rows):
            raise ValueError('IDs must be unique')
    return result


def snapshot(path, demo=False):
    try:
        data = read_file(path)
        if not demo:
            sample = datetime.fromisoformat(data['collectedAt'].replace('Z','+00:00'))
            age = (datetime.now(timezone.utc)-sample).total_seconds()
            if not 0 <= age <= 120:
                return {}
        for key in ('hosts', 'apps', 'network', 'backup', 'sources'):
            if not isinstance(data.get(key, {}), dict):
                return {}
        for key in ('hosts', 'apps'):
            if any(not isinstance(row, dict) for row in data.get(key, {}).values()):
                return {}
        for key in ('storage','disks','processes','topRam','reports','events'):
            if not isinstance(data.get(key, []), list) or any(not isinstance(r, dict) for r in data.get(key, [])):
                return {}
        return {key: data[key] for key in ('hosts','apps','network','backup','sources',
                'storage','disks','processes','topRam','reports','events','collectedAt','processHost') if key in data}
    except (KeyError, AttributeError, TypeError, ValueError, OSError, OverflowError):
        return {}


def serve(args):
    folder = ROOT / ('examples' if args.demo else 'local')
    path = folder/'catalog.json'
    config = {'hosts': [], 'groups': []} if args.setup and not path.exists() else catalog(path)
    if args.setup and not args.profile_dir:
        args.profile_dir = folder/'profiles'
    access = Access(args.access_dir) if not args.demo or args.profile_dir else None
    profile = None
    if args.profile_dir:
        def provider(previous, preferred):
            if args.photos:
                return random_photo(previous, preferred)
            if re.fullmatch('[0-2]', preferred or ''):
                previous = str((int(preferred)-1) % 3)
            return studio(previous)
        namespace = ('demo' if args.demo else 'local') + ('-photos' if args.photos else '-studio')
        profile = Profile(args.profile_dir / namespace, provider)
    checks = HealthChecks('' if args.demo else os.getenv('HOME_OPS_HEALTH_URLS', ''))
    options = dict(setup=args.setup, healthUrls=list(checks.urls), updates=args.updates, shared=bool(profile), version=VERSION, demo=args.demo, weather=args.weather, photos=args.photos)
    src = ROOT/'src'
    options['protected'] = bool(access)
    source_file = folder/'integrations.json'
    try:
        sources = [] if args.demo else (read_file(source_file) if source_file.exists()
                                        else json.loads(os.getenv('HOME_OPS_INTEGRATIONS') or '[]'))
        integrations = Integrations(sources, profile.file.parent / "connections.json" if profile and not args.demo else None)
    except VaultError as error:
        raise SystemExit(str(error)) from None
    except (ValueError, KeyError, TypeError, RecursionError):
        raise SystemExit('Check the server integration configuration against docs/integrations.md') from None
    options['workspace'] = bool(profile and not args.demo)
    hosts = Hosts(profile.file.parent/'agents.json', config['hosts']) if options['workspace'] else None
    auth_js = 'const accessStyles=' + json.dumps((src/'access.css').read_text(encoding='utf-8')) + ';\n' + (src/'access.js').read_text(encoding='utf-8')
    scripts = [f"const options={json.dumps(options)};", 'const styles='+json.dumps('\n'.join((src/name).read_text(encoding='utf-8') for name in ('styles.css','workspace.css')))+';', auth_js]
    scripts += [(src/name).read_text(encoding='utf-8') for name in ('registry.js','telemetry.js','sync.js','weather.js','editor.js','setup.js','hosts.js','workspace.js','dashboard.js')]
    bundle = ("(async () => {\n'use strict';\n"+'\n'.join(scripts)+'\n})();').encode()
    entry = ("(() => {\n'use strict';\n" + auth_js +
             '\nentryPage();})();').encode()

    def layout():
        return profile.read().get('launcher', {}).get('value', {}) if profile else {}

    def available():
        return shareable(config, layout())

    def readings():
        data = snapshot(folder/'telemetry.json', args.demo)
        if checks.urls:
            checks.merge(data, config, layout())
        return data

    ports = {args.port}
    if args.container:
        ports.add(int(os.getenv('HOME_OPS_PORT', args.port)))
    allowed = {f'{host}:{port}' for host in ('localhost','127.0.0.1') for port in ports}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass  # Never log city queries or request paths.

        def session(self):
            cookies = SimpleCookie()
            try:
                cookies.load(self.headers.get('Cookie', ''))
            except CookieError:
                return ''
            item = cookies.get('ho_session_' + str(args.port))
            return item.value if item and re.fullmatch('[A-Za-z0-9_-]{43}', item.value) else ''

        def reply(self, body, mime, photo=None, status=200):
            self.send_response(status)
            self.send_header('Content-Type', mime)
            self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
            self.send_header('X-Frame-Options', 'DENY')
            if getattr(self, 'new_token', None) is not None:
                cookie = f'ho_session_{args.port}={self.new_token}; Path=/; HttpOnly; SameSite=Strict'
                if not self.new_token:
                    cookie += '; Max-Age=0'
                if self.headers.get('Origin', '').startswith('https://'):
                    cookie += '; Secure'
                self.send_header('Set-Cookie', cookie)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('X-Content-Type-Options', 'nosniff')
            if photo is not None:
                self.send_header('X-Photo-Id', photo)
            self.end_headers()
            self.wfile.write(body)

        def send_json(self, data, status=200):
            self.reply(json.dumps(data, allow_nan=False).encode(), 'application/json', status=status)

        def agent(self):
            # Agent requests never use browser cookies or admin sessions.
            auth = self.headers.get('Authorization', '')
            if (self.headers.get('Host') not in allowed or 'Origin' in self.headers or
                    'Cookie' in self.headers or not auth.startswith('Bearer ')):
                return self.send_error(403)
            try:
                if not hosts.submit(auth[7:], read_change(self, 2048)):
                    return self.send_error(401)
                return self.send_json({'ok': True})
            except (TypeError, ValueError, RecursionError, OSError):
                return self.send_error(400)

        def do_POST(self):
            if hosts and self.path == '/api/agent':
                return self.agent()
            if self.headers.get('Host') not in allowed or not same_origin(self):
                return self.send_error(403)
            kind = self.headers.get('X-Home-Ops')
            try:
                if access and self.path.startswith('/api/access/') and kind == 'access':
                    result, self.new_token = access.action(self.path[12:], read_change(self),
                                                           self.session(), available,
                                                           agent=self.headers.get('User-Agent', '')[:512],
                                                           readings=readings)
                    return self.send_json(result)
                if not profile or (access and not access.signed_in(self.session())):
                    return self.send_error(401)
                if hosts and self.path == '/api/hosts' and kind == 'hosts':
                    change = read_change(self, 4096)
                    if not access.can_edit(self.session()):
                        return self.send_error(428)
                    result = hosts.change(change)
                    if result is None:
                        return self.send_error(409)
                    return self.send_json(result)
                if options['workspace'] and self.path == '/api/connections' and kind == 'connections':
                    change = read_change(self)
                    if not access.can_edit(self.session()):
                        return self.send_error(428)
                    if isinstance(change, dict) and change.get('op') == 'test':
                        result = integrations.test(change)
                        if result is None:
                            return self.send_error(409)
                        return self.send_json(result)
                    if not integrations.change(change):
                        return self.send_error(409)
                    return self.send_json({'ok': True})
                if options['workspace'] and self.path in ('/api/restore','/api/undo') and kind=='backup':
                    document = read_change(self, 768*1024)
                    if not access.can_edit(self.session()):
                        return self.send_error(428)
                    profile.restore(document,undo=self.path=='/api/undo')
                    return self.send_json({'ok':True})
                if self.path == '/api/profile' and kind == 'profile':
                    change = read_change(self)
                    if access and isinstance(change, dict) and change.get('section') in ('launcher','boards') and not access.can_edit(self.session()):
                        return self.send_error(428)
                    result = profile.update(change)
                    if result is None:
                        return self.send_error(409)
                    return self.send_json(result)
                if self.path == '/api/background' and kind == 'photo':
                    key, body = profile.background(*photo_request(self))
                    return self.reply(body, 'image/jpeg' if args.photos else 'image/svg+xml', key)
            except Denied as error:
                return self.send_error(error.status)
            except (TypeError, ValueError, KeyError, RecursionError):
                return self.send_error(400)
            except VaultError as error:
                return self.send_json(dict(error=str(error)), 503)
            except (OSError, HTTPException):
                return self.send_error(503)
            self.send_error(403)

        def do_GET(self):
            if self.headers.get('Host') not in allowed:
                return self.send_error(403)
            path, _, query = self.path.partition('?')
            if path == '/':
                page = PAGE.replace(b'/custom.js', b'/entry.js') if access and not access.signed_in(self.session()) else PAGE
                return self.reply(page, 'text/html; charset=utf-8')
            if self.headers.get('Sec-Fetch-Site', 'none') not in ('same-origin', 'none'):
                return self.send_error(403)
            if access and path == '/entry.js':
                return self.reply(entry, 'text/javascript; charset=utf-8')
            if access and path == '/api/guest':
                return self.send_json(dict(paired=bool(access.owner), container=args.container, classic=not args.setup,
                                           apps=access.guest(available, readings)))
            if path == '/healthz':
                return self.reply(b'ok', 'text/plain')
            if path == '/mark.svg':
                color = parse_qs(query).get('accent',[''])[0]
                mark = MARK.replace(b'edbd82',color.encode()) if re.fullmatch('[a-fA-F0-9]{6}',color) else MARK
                return self.reply(mark, 'image/svg+xml')
            if access and not access.signed_in(self.session()):
                return self.send_error(401)
            if path == '/custom.js':
                return self.reply(bundle, 'text/javascript; charset=utf-8')
            if hosts and path == '/api/hosts' and self.headers.get('X-Home-Ops') == 'hosts':
                return self.send_json(hosts.catalog())
            if hosts and path == '/agent.py':
                return self.reply((ROOT/'collect.py').read_bytes(), 'application/octet-stream')
            if options['workspace'] and path == '/api/connections' and self.headers.get('X-Home-Ops') == 'connections':
                return self.send_json(integrations.catalog())
            if path == '/api/catalog':
                return self.send_json(config)
            if path == '/api/telemetry':
                data = readings()
                if hosts:
                    hosts.merge(data)
                if integrations.sources:
                    data['integrations'] = integrations.read()
                return self.send_json(data)
            if options['workspace'] and path == '/api/export' and self.headers.get('X-Home-Ops')=='backup':
                return self.reply(json.dumps(profile.export(),ensure_ascii=False,allow_nan=False,
                                             separators=(',',':')).encode(),'application/json')
            kind = self.headers.get('X-Home-Ops')
            if path == '/api/release' and kind == 'release-now' and not query:
                return self.send_json(release_status(force=True))
            if path == '/api/release' and kind == 'release' and args.updates:
                return self.send_json(release_status())
            if profile and path == '/api/profile' and kind == 'profile':
                return self.send_json(dict(profile.read(), migrate=not args.setup))
            if path == '/api/weather' and kind == 'weather' and args.weather:
                try:
                    data = weather(query)
                except (OSError, HTTPException, KeyError, TypeError, ValueError):
                    data = None
                return self.send_json(data or {'unavailable':True})
            if not profile and path == '/api/background' and kind == 'photo':
                previous = self.headers.get('X-Previous-Photo')
                preferred = self.headers.get('X-Preferred-Photo')
                if not args.photos and re.fullmatch('[0-2]', preferred or ''):
                    previous = str((int(preferred)-1) % 3)
                if not args.photos:
                    key, body = studio(previous)
                    return self.reply(body, 'image/svg+xml',key)
                try:
                    key, body = random_photo(previous, preferred)
                    return self.reply(body, 'image/jpeg',key)
                except (HTTPException, OSError, ValueError):
                    return self.send_error(503)
            self.send_error(404)

    address = '0.0.0.0' if args.container else '127.0.0.1'
    with ThreadingHTTPServer((address, args.port),Handler) as httpd:
        print(f'HOME OPS - http://127.0.0.1:{args.port} - {"Demo" if args.demo else "Local"}',flush=True)
        httpd.serve_forever()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--access-dir', type=Path, default=Path(os.getenv('HOME_OPS_ACCESS_DIR', ROOT/'local'/'access')),
                        help='Persistent private admin directory')
    operation = parser.add_mutually_exclusive_group()
    operation.add_argument('--pair', action='store_true', help='Create a one-time admin setup code')
    operation.add_argument('--recover', action='store_true', help='Create an admin recovery code')
    parser.add_argument('--profile-dir', type=Path,
                        help='Share settings and wallpaper across all clients of this trusted instance')
    parser.add_argument('--port',type=int,default=8080)
    parser.add_argument('--container', action='store_true',
                        help='Listen on all interfaces inside a container. Publish on loopback only.')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--setup', action='store_true', help='Set up a persistent launcher in the browser')
    mode.add_argument('--demo',action='store_true',help='Read fictional examples only')
    parser.add_argument('--updates', action='store_true', help='Check GitHub releases when About opens')
    parser.add_argument('--photos',action='store_true',help='Allow remote backgrounds from Picsum')
    parser.add_argument('--weather',action='store_true',help='Enable city search and forecasts from Open-Meteo')
    try:
        args = parser.parse_args()
        if args.pair or args.recover:
            if not sys.stdout.isatty():
                parser.error('Use an interactive terminal for pairing.')
            try:
                code = Access(args.access_dir).issue(args.recover)
            except ValueError as exc:
                parser.error(str(exc))
            print('Private one-time code (expires in 10 minutes):', code)
        else:
            serve(args)
    except FileNotFoundError:
        parser.error('Create local/catalog.json first or run with --demo')
    except KeyboardInterrupt:
        pass
