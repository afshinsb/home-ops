"""Single owner, explicit guest grants, and short-lived server-side sessions."""
import hashlib
import hmac
import json
import secrets
import time
from threading import RLock
from urllib.parse import urlsplit

from src.profile_store import replace_file, require


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**17,
                          r=8, p=1, maxmem=192 * 1024**2, dklen=32).hex()


def shareable(config, layout):
    """Resolve current links and bind permission to ID, name and exact URL."""
    source = {app['id']: app for group in config['groups'] for app in group['services']}
    for key, edit in layout.get('edits', {}).items():
        if key in source or edit.get('custom'):
            source[key] = {**source.get(key, {}), **edit}
    order = [i for g in layout.get('groups', []) for i in g['items']]
    categories = {a['id']:g.get('category', 'other').title() for g in config['groups'] for a in g['services']}
    categories.update({i:g['name'] for g in layout.get('groups', []) for i in g['items']})
    result = {}
    for key in dict.fromkeys(order + list(source)):
        if key not in source or key in layout.get('hidden', []):
            continue
        app = source[key]
        href = app.get('href')
        if not href or any(c in href for c in ('?', '#', '\\')) or any(ord(c) < 33 for c in href):
            continue
        try:
            url = urlsplit(href)
            if url.port == 0:
                continue
        except ValueError:
            continue
        if url.scheme not in ('http', 'https') or not url.hostname or url.username is not None:
            continue
        name = app['name']
        grant = digest(json.dumps([key, name, href]))
        result[grant] = dict(name=name, href=href, key=key, category=categories.get(key) or 'Other')
    return result


def device_label(agent):
    # Display hints only. Never use browser identification to authorize access.
    browser = next((name for tag,name in (
        ('Edg','Edge'), ('OPR/','Opera'), ('Firefox/','Firefox'), ('FxiOS/','Firefox'),
        ('Chrome/','Chrome'), ('CriOS/','Chrome'), ('Safari/','Safari')) if tag in agent), 'Browser')
    system = next((name for tag,name in (
        ('iPhone','iPhone'), ('iPad','iPad'), ('Android','Android'), ('Windows','Windows'),
        ('Macintosh','Mac'), ('CrOS','ChromeOS'), ('Linux','Linux')) if tag in agent), '')
    return browser + (' on ' + system if system else '')


class Denied(Exception):
    def __init__(self, status=403):
        self.status = status


class Access:
    def __init__(self, folder):
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.file = folder / 'owner.json'
        self.pair_file = folder / 'pair.json'
        self.lock = RLock()
        self.owner = json.loads(self.file.read_bytes()) if self.file.exists() else None
        self.sessions = {}
        self.failures = []

    def issue(self, recovery):
        if bool(self.owner) != recovery:
            raise ValueError('Use --recover for an existing account or --pair for initial setup.')
        code = secrets.token_hex(8)
        item = dict(hash=digest(code), expires=time.time()+600,
                    owner=digest(self.owner['hash']) if self.owner else None)
        replace_file(self.pair_file, json.dumps(item).encode())
        return code

    def _save(self, owner):
        replace_file(self.file, json.dumps(owner).encode())
        self.owner = owner

    def _set_password(self, password, grants):
        require(isinstance(password, str) and 15 <= len(password) <= 256 and password.strip())
        salt = secrets.token_hex(16)
        self._save(dict(salt=salt, hash=password_hash(password, salt), grants=grants))
        self.sessions.clear()

    def _limit(self):
        now = time.monotonic()
        self.failures = [t for t in self.failures if now-t < 60]
        if len(self.failures) >= 5:
            raise Denied(429)

    def _failed(self):
        self.failures.append(time.monotonic())
        raise Denied(403)

    def _verify(self, password):
        self._limit()
        if not self.owner or not isinstance(password, str) or not 1 <= len(password) <= 256:
            self._failed()
        if not hmac.compare_digest(password_hash(password, self.owner['salt']), self.owner['hash']):
            self._failed()
        self.failures.clear()

    def _expire(self):
        now = time.monotonic()
        self.sessions = {k:s for k,s in self.sessions.items()
                         if now-s['start'] < 43200 and now-s['active'] < 1800}

    def _session(self, device):
        self._expire()
        if len(self.sessions) >= 8:
            self.sessions.pop(next(iter(self.sessions)))
        token = secrets.token_urlsafe(32)
        now = time.monotonic()
        self.sessions[digest(token)] = dict(start=now, active=now, verified=now, created=int(time.time()),
                                            device=device, id=secrets.token_hex(12))
        return token

    def signed_in(self, token):
        with self.lock:
            self._expire()
            return digest(token) in self.sessions

    def can_edit(self, token):
        with self.lock:
            return self.signed_in(token) and time.monotonic()-self.sessions[digest(token)]['verified'] < 900

    def _devices(self, key):
        now = time.monotonic()
        return [dict(id=s['id'], device=s['device'], current=k==key, created=s['created'],
                     idle=int(now-s['active']), remaining=max(0,int(min(
                         1800-(now-s['active']),43200-(now-s['start'])))))
                for k,s in sorted(self.sessions.items(),key=lambda item:(item[0]!=key,-item[1]['active']))]

    def _revision(self, links):
        return digest(json.dumps([[(k,a['category']) for k,a in links.items()],self.owner['grants']],sort_keys=True))

    def action(self, op, payload, token, available, *, agent="", readings=None):
        with self.lock:
            require(isinstance(payload, dict))
            device = device_label(agent)
            if op == 'pair':
                self._limit()
                code = payload.get('code')
                if not isinstance(code, str) or not self.pair_file.exists():
                    self._failed()
                item = json.loads(self.pair_file.read_bytes())
                if (time.time() >= item['expires'] or
                        item['owner'] != (digest(self.owner['hash']) if self.owner else None) or
                        not hmac.compare_digest(item['hash'], digest(code.strip().lower()))):
                    self._failed()
                self._set_password(payload.get('password'), {})
                self.pair_file.unlink(missing_ok=True)
                self.failures.clear()
                return {}, self._session(device)
            if op == 'login':
                self._verify(payload.get('password'))
                return {}, self._session(device)
            if not self.signed_in(token):
                raise Denied(401)
            key = digest(token)
            if op == 'edit':
                if 'current' in payload:
                    self._verify(payload['current'])
                    self.sessions[key]['verified'] = time.monotonic()
                return dict(allowed=self.can_edit(token)), None
            if op == 'logout':
                self.sessions.pop(key)
                return {}, ''
            if op == 'active':
                self.sessions[key]['active'] = time.monotonic()
                return {}, None
            if op == 'check':
                return {}, None
            if op == 'devices':
                return dict(devices=self._devices(key)), None
            if op == 'revoke-one':
                target=next((k for k,s in self.sessions.items() if s['id']==payload.get('id')),None)
                if not target or target==key:
                    raise Denied(409)
                self.sessions.pop(target)
            elif op == 'revoke':
                self.sessions = {key:self.sessions[key]}
            elif op == 'password':
                self._verify(payload.get('current'))
                require(payload.get('password') != payload.get('current'))
                self._set_password(payload.get('password'), self.owner['grants'])
                return {}, self._session(device)
            elif op in ('share','preview'):
                grants = payload.get('grants')
                require(isinstance(grants, dict))
                links = available()
                if payload.get('revision') != self._revision(links):
                    raise Denied(409)
                require(all(k in links and v in ('link','status') for k,v in grants.items()))
                if op == 'preview':
                    return dict(apps=self._guest_rows(links, grants, readings)), None
                if any(k not in self.owner['grants'] or (v == 'status' and self.owner['grants'][k] != v)
                       for k,v in grants.items()):
                    self._verify(payload.get('current'))
                self._save(dict(self.owner, grants=grants))
            elif op != 'details':
                raise Denied()
            if op != 'share':
                links = available()
            apps = [dict(name=a['name'], href=a['href'], id=k, category=a['category'],
                         grant=self.owner['grants'].get(k, 'private')) for k,a in links.items()]
            return dict(apps=apps, devices=self._devices(key), revision=self._revision(links),
                        sessions=len(self.sessions), since=self.sessions[key]['created']), None

    def guest(self, available, readings):
        with self.lock:
            grants = self.owner['grants'] if self.owner else {}
            if not grants:
                return []
            return self._guest_rows(available(), grants, readings)

    @staticmethod
    def _guest_rows(links, grants, readings):
        apps = []
        data = None
        for key, app in links.items():
            if key not in grants:
                continue
            row = dict(name=app['name'], href=app['href'])
            if grants[key] == 'status':
                if data is None:
                    data = readings().get('apps', {})
                status = data.get(app['key'], {}).get('status')
                row['status'] = status if status in ('healthy','reachable','offline','down','degraded') else 'unknown'
            apps.append(row)
        return apps
