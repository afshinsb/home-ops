"""Registered agents push metrics and optional shortcut suggestions. No shell or host polling."""
from datetime import datetime, timezone
import hashlib
import hmac
import json
import re
import secrets
from threading import Lock
from time import monotonic

from src.discovery import reviewed
from src.profile_store import replace_file, require

LIMIT = 64
STALE = 45
METRICS = {'cpu', 'ram', 'disk', 'uptime', 'rx', 'tx'}


def digest(value):
    return hashlib.sha256(value.encode('ascii')).hexdigest()


def label(value, limit):
    require(isinstance(value, str) and len(value.strip()) <= limit and
            (not value or value.isprintable()))
    return value.strip()


class Hosts:
    def __init__(self, path, fixed):
        self.path = path
        self.fixed = fixed
        self.rows = json.loads(path.read_bytes()) if path.exists() else {}
        require(isinstance(self.rows, dict) and len(self.rows) <= LIMIT)
        for key, row in self.rows.items():
            require(re.fullmatch('agent_[a-f0-9]{20}', key) and
                    key not in {host['id'] for host in fixed})
            require(label(row['name'], 60) and re.fullmatch('[a-f0-9]{64}', row['digest']))
            label(row['role'], 40)
        self.lock = Lock()
        self.revision = secrets.token_hex(12)
        self.samples = {}

    def _catalog(self):
        return [dict(id=key, name=row['name'], role=row['role'], icon='server',
                     description=row['role'] or 'HOME OPS agent')
                for key, row in self.rows.items()]

    def catalog(self):
        with self.lock:
            return dict(revision=self.revision, limit=LIMIT, hosts=self._catalog(),
                        fixed=self.fixed)

    def change(self, change):
        require(isinstance(change, dict))
        with self.lock:
            if change['revision'] != self.revision:
                return None
            op = change['op']
            require(op in ('add', 'edit', 'rotate', 'remove'))
            rows = self.rows.copy()
            if op == 'add':
                require(len(rows) < LIMIT)
                key = 'agent_' + secrets.token_hex(10)
                require(key not in rows and all(h['id'] != key for h in self.fixed))
                rows[key] = {}
            else:
                key = change['id']
                require(key in rows)
                rows[key] = rows[key].copy()
            if op in ('add', 'edit'):
                name = label(change['name'], 60)
                require(name and all(h['name'].casefold() != name.casefold()
                                     for h in self.fixed + self._catalog() if h['id'] != key))
                rows[key].update(name=name, role=label(change.get('role', ''), 40))
            result = dict(id=key)
            if op in ('add', 'rotate'):
                token = key + '.' + secrets.token_urlsafe(32)
                rows[key]['digest'] = digest(token)
                result['token'] = token
            elif op == 'remove':
                del rows[key]
            replace_file(self.path, json.dumps(rows).encode())
            self.rows = rows
            self.revision = secrets.token_hex(12)
            if op != 'edit':
                self.samples.pop(key, None)
            return result

    def submit(self, token, sample):
        if not re.fullmatch(r'agent_[a-f0-9]{20}\.[a-zA-Z0-9_-]{43}', token):
            return False
        key = token.partition('.')[0]
        with self.lock:
            if key not in self.rows or not hmac.compare_digest(self.rows[key]['digest'], digest(token)):
                return False
            require(isinstance(sample, dict))
            sample = sample.copy()
            suggestions = reviewed(sample.pop('suggestions', []),32)
            require(set(sample) == METRICS)
            for field, value in sample.items():
                require(type(value) in (int, float) and 0 <= value <=
                        (100 if field in ('cpu', 'ram', 'disk') else 10**15))
            now = datetime.now(timezone.utc).isoformat()
            self.samples[key] = (monotonic(), now, sample, suggestions)
            return True

    def suggestions(self):
        with self.lock:
            return [app for key,(stamp,_,_,apps) in self.samples.items()
                    if key in self.rows and monotonic()-stamp<=STALE for app in apps][:128]

    def merge(self, data):
        with self.lock:
            data['managedHosts'] = self._catalog()
            for key in self.rows:
                hosts = data.setdefault('hosts', {})
                if key not in self.samples:
                    hosts[key] = dict(status='unknown', availability='Waiting for agent')
                    continue
                stamp, at, sample, suggestions = self.samples[key]
                if monotonic() - stamp > STALE:
                    hosts[key] = dict(status='offline', availability='Signal lost', lastSeen=at)
                else:
                    hosts[key] = dict(sample, status='running', availability='Agent connected',
                                      healthNote='The agent is reporting resource use.', lastSeen=at)
