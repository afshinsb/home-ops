"""Optional read-only integrations. Only the operator can supply network targets."""
import base64
from http.client import HTTPConnection, HTTPSConnection, HTTPException
import json
from math import isfinite
import os
import re
import secrets
from threading import Lock, Thread
from time import monotonic
from urllib.parse import urlsplit

from src import vault
from src.profile_store import identifier, require

PATHS = {
    'docker': '/containers/json?all=1',
    'proxmox': '/api2/json/cluster/resources',
    'jellyfin': '/Sessions',
    'plex': '/status/sessions',
    'pihole': '/api/stats/summary',
    'adguard': '/control/stats',
    'sonarr': '/api/v3/queue?page=1&pageSize=1',
    'radarr': '/api/v3/queue?page=1&pageSize=1',
    'qbittorrent': '/api/v2/transfer/info',
    'emby': '/Sessions',
    'lidarr': '/api/v1/queue?page=1&pageSize=1',
    'readarr': '/api/v1/queue?page=1&pageSize=1',
    'prowlarr': '/api/v1/indexer',
    'seerr': '/api/v1/request/count',
    'portainer': '/api/endpoints',
    'homeassistant': '/api/states',
    'prometheus': '/api/v1/targets?state=active',
    'alertmanager': '/api/v2/alerts',
    'traefik': '/api/http/routers',
    'immich': '/api/server/statistics',
    'json': '',
}
HEADERS = {'sonarr':'X-Api-Key', 'radarr':'X-Api-Key', 'plex':'X-Plex-Token',
           'jellyfin':'X-Emby-Token', 'pihole':'X-FTL-SID', 'emby':'X-Emby-Token',
           **dict.fromkeys(('lidarr','readarr','prowlarr','seerr','portainer','immich'), 'X-Api-Key')}


def address(value):
    require(isinstance(value, str) and len(value) <= 1024 and value.isascii()
            and all(ord(c) > 32 and ord(c) != 127 for c in value)
            and not any(c in value for c in ('?', '#', '\\')))
    url = urlsplit(value)
    require(url.scheme in ('http', 'https') and url.hostname and url.username is None and url.port != 0)
    return url


def validate_source(item):
    require(isinstance(item, dict) and item.keys() <= {'id','name','type','url','link','fields','webOrigin'})
    require(identifier(item['id']) and re.fullmatch('[a-z][a-z0-9_]{0,31}',item['id']))
    require(item['type'] in PATHS and isinstance(item['name'],str) and 0 < len(item['name']) <= 60)
    address(item['url'])
    if 'webOrigin' in item:
        origin = address(item['webOrigin'])
        require(item['type']=='docker' and origin.port is None and origin.path in ('','/'))
    if 'link' in item:
        address(item['link'])
    if item['type']=='json':
        fields = item['fields']
        require(isinstance(fields,dict) and 1 <= len(fields) <= 6)
        for label, path in fields.items():
            require(0 < len(label) <= 32 and identifier(path))


def request(source):
    url = address(source['url'])
    kind = source['type']
    headers = {'Accept':'application/json', 'User-Agent':'HOME-OPS'}
    secret = source['credential'] if 'credential' in source else os.getenv('HOME_OPS_KEY_'+source['id'].upper())
    if secret:
        require(url.scheme == 'https' or url.hostname in ('localhost','127.0.0.1','::1'))
        if kind == 'adguard':
            headers['Authorization'] = 'Basic '+base64.b64encode(secret.encode()).decode()
        elif kind in HEADERS:
            headers[HEADERS[kind]] = secret
        else:
            headers['Authorization'] = ('PVEAPIToken=' if kind == 'proxmox' else 'Bearer ')+secret
    client = HTTPSConnection if url.scheme == 'https' else HTTPConnection
    conn = client(url.hostname, url.port, timeout=4)
    try:
        conn.request('GET', url.path.rstrip('/')+PATHS[kind] or '/', headers=headers)
        response = conn.getresponse()
        if response.status != 200:
            raise HTTPException('HTTP '+str(response.status))
        body = response.read(2097153)
        require(len(body) <= 2097152)
        return json.loads(body)
    finally:
        conn.close()


def metrics(source, data):
    kind = source['type']
    if kind == 'docker':
        require(isinstance(data,list))
        values = {'Running':sum(x['State']=='running' for x in data),'Containers':len(data)}
    elif kind == 'proxmox':
        rows = data['data']
        guests = [x for x in rows if x['type'] in ('qemu','lxc')]
        values = {'Nodes':sum(x['type']=='node' for x in rows),
                  'Running':sum(x.get('status')=='running' for x in guests),'Guests':len(guests)}
    elif kind in ('jellyfin','emby'):
        require(isinstance(data,list))
        values = {'Playing':sum(bool(x.get('NowPlayingItem')) for x in data),'Sessions':len(data)}
    elif kind == 'plex':
        values = {'Streams':data['MediaContainer']['size']}
    elif kind == 'pihole':
        values = {'Queries':data['queries']['total'],'Blocked':data['queries']['blocked']}
    elif kind == 'adguard':
        values = {'Queries':data['num_dns_queries'],'Blocked':data['num_blocked_filtering']}
    elif kind in ('sonarr','radarr','lidarr','readarr'):
        values = {'Queue':data['totalRecords']}
    elif kind == 'qbittorrent':
        values = {'Down B/s':data['dl_info_speed'],'Up B/s':data['up_info_speed']}
    elif kind == 'immich':
        values = {'Photos':data['photos'], 'Videos':data['videos']}
    elif kind == 'seerr':
        values = {'Requests':data['total'], 'Pending':data['pending']}
    elif kind == 'prometheus':
        rows = data['data']['activeTargets']
        require(isinstance(rows, list))
        values = {'Targets':len(rows), 'Up':sum(row['health']=='up' for row in rows)}
    elif kind in ('portainer','prowlarr','homeassistant','traefik','alertmanager'):
        require(isinstance(data, list))
        if kind == 'portainer':
            values = {'Environments':len(data), 'Up':sum(row['Status']==1 for row in data)}
        elif kind == 'prowlarr':
            values = {'Indexers':len(data), 'Enabled':sum(row['enable'] is True for row in data)}
        elif kind == 'homeassistant':
            values = {'Entities':len(data), 'Unavailable':sum(row['state']=='unavailable' for row in data)}
        elif kind == 'traefik':
            values = {'HTTP routers':len(data), 'Enabled':sum(row['status']=='enabled' for row in data)}
        else:
            values = {'Alerts':len(data), 'Active':sum(row['status']['state']=='active' for row in data)}
    elif kind == 'json':
        values = {}
        for label,path in source['fields'].items():
            value = data
            for part in path.split('.'):
                value = value[part]
            values[label] = value
    else:
        raise ValueError('Unknown integration')
    require(all(type(v) in (int,float) and isfinite(v) for v in values.values()))
    return values


def docker_links(row, origin):
    """Use the configured Docker inventory only. Explicit links take priority."""
    labels = row.get('Labels') or {}
    if not isinstance(labels,dict) or labels.get('homeops.hide') == 'true':
        return
    names = row.get('Names')
    fallback = names[0] if isinstance(names,list) and names else 'Container'
    name = (labels.get('homeops.name') or labels.get('homepage.name') or
            labels.get('com.docker.compose.service') or fallback)
    if not isinstance(name, str) or not name.strip('/ '):
        return
    name = name.strip('/ ')[:60]
    for field in ('homeops.url','homepage.href'):
        if field in labels:
            try:
                address(labels[field])
            except ValueError:
                return
            yield name, labels[field]
            return
    if not origin or row.get('State') != 'running':
        return
    # Port mappings are suggestions only. Never connect to inferred destinations.
    for mapping in row.get('Ports') or []:
        if not isinstance(mapping,dict) or mapping.get('Type') != 'tcp':
            continue
        private, public = mapping.get('PrivatePort'), mapping.get('PublicPort')
        if private not in (80,443,3000,5000,8000,8080,8096,8123,8443,8888,9000):
            continue
        if type(public) is int and 0 < public < 65536:
            yield name, origin.rstrip('/') + ':' + str(public) + '/'


def discover(source, rows):
    apps = []
    if source.get('link'):
        apps.append(dict(name=source['name'], href=source['link'], kind=source['type']))
    if source['type']=='proxmox':
        base = (source.get('link') or source['url']).rstrip('/')
        for row in rows.get('data',[]):
            if row.get('type') not in ('qemu','lxc') or row.get('status')!='running':
                continue
            vmid = str(row.get('vmid',''))
            if not re.fullmatch('[0-9]{1,9}',vmid):
                continue
            title = str(row.get('name') or row['type'].upper()+' '+vmid)[:60]
            apps.append(dict(name=title,href=base+'/#v1:0:='+row['type']+'%2F'+vmid,kind='proxmox'))
            if len(apps)>=32:
                break
    if source['type']=='docker':
        seen = {a['href'] for a in apps}
        for row in rows:
            for name, link in docker_links(row,source.get('webOrigin')):
                if link in seen:
                    continue
                seen.add(link)
                apps.append(dict(name=name,href=link,kind='docker'))
                if len(apps) >= 32:
                    return apps
    return apps


class Integrations:
    def __init__(self, sources, store=None):
        require(isinstance(sources,list) and len(sources)<=24)
        self.sources = {}
        for source in sources:
            validate_source(source)
            require(source['id'] not in self.sources)
            self.sources[source['id']] = source
        self.fixed = self.sources.copy()
        self.store = store
        self.revision = secrets.token_hex(16)
        if store and store.exists():
            saved, migrate = vault.load(store)
            require(isinstance(saved, list) and len(saved)+len(sources) <= 24)
            for item in saved:
                require(isinstance(item, dict))
                credential = item.pop('credential')
                self._validate(item, credential)
                require(item['id'] not in self.sources)
                self.sources[item['id']] = dict(item, credential=credential)
            if migrate:
                vault.save(store, [v for k,v in self.sources.items() if k not in self.fixed])
        self.testing = False
        self.results = {}
        self.pending = set()
        self.lock = Lock()

    @staticmethod
    def _validate(item, credential):
        validate_source(item)
        require(item['name'].strip() and isinstance(credential, str) and len(credential) <= 4096)
        if credential:
            require(credential.isascii() and credential.isprintable())
            url = address(item['url'])
            require(url.scheme == 'https' or url.hostname in ('localhost','127.0.0.1','::1'))

    def catalog(self):
        with self.lock:
            items = []
            for key, source in self.sources.items():
                if key in self.fixed:
                    items.append(dict(id=key, name=source['name'], type=source['type'], fixed=True))
                else:
                    public = source.copy()
                    public['hasKey'] = bool(public.pop('credential'))
                    items.append(public)
            return dict(items=items, revision=self.revision)

    def _candidate(self, payload, key):
        item = payload['source']
        require(isinstance(item, dict) and 'id' not in item)
        item = dict(item, id=key)
        previous = self.sources.get(key, {})
        credential = payload.get('credential', previous.get('credential', ''))
        # Never forward a stored key to a different endpoint or adapter.
        if credential and 'credential' not in payload:
            require(all(item[k] == previous[k] for k in ('url','type')))
        self._validate(item, credential)
        return dict(item, credential=credential)

    def test(self, payload):
        # Validate exactly like Save. Never consult an environment key for a draft.
        with self.lock:
            if payload['revision'] != self.revision:
                return None
            key = payload.get('id')
            require(key is None or (key in self.sources and key not in self.fixed))
            candidate = self._candidate(payload, key or 'ui_preview')
            if self.testing:
                return {'status':'busy'}
            self.testing = True
        try:
            return {'status':self._probe(candidate, preview=True)['status']}
        finally:
            with self.lock:
                self.testing = False

    def change(self, payload):
        require(self.store and isinstance(payload, dict))
        with self.lock:
            if payload['revision'] != self.revision:
                return False
            updated = self.sources.copy()
            op = payload['op']
            if op == 'add':
                require(len(updated) < 24)
                key = 'ui_' + secrets.token_hex(12)
                require(key not in updated)
            else:
                key = payload['id']
                require(key in updated and key not in self.fixed)
            if op == 'remove':
                del updated[key]
            else:
                require(op in ('add','edit'))
                updated[key] = self._candidate(payload, key)
            saved = [v for k,v in updated.items() if k not in self.fixed]
            vault.save(self.store, saved)
            self.sources = updated
            self.results.pop(key, None)
            self.revision = secrets.token_hex(16)
            return True

    @staticmethod
    def _probe(source, preview=False):
        result = dict(status='offline', metrics={}, apps=[])
        try:
            raw = request(source)
            result = dict(status='reachable',metrics=metrics(source,raw),apps=[] if preview else discover(source,raw))
        except HTTPException as error:
            if str(error) in ('HTTP 401','HTTP 403'):
                result['status'] = 'unauthorized'
            else:
                result['status'] = 'degraded'
        except OSError:
            pass
        except (ValueError, KeyError, TypeError, AttributeError, OverflowError, RecursionError):
            result['status'] = 'invalid'
        return result

    def _poll(self, key, source=None):
        if source is None:
            source = self.sources[key]
        result = dict(status='offline', metrics={}, apps=[])
        try:
            result = self._probe(source)
        finally:
            with self.lock:
                if self.sources.get(key) is source:
                    self.results[key] = monotonic(), result
                self.pending.discard(key)

    def read(self):
        items = []
        with self.lock:
            for key, source in self.sources.items():
                stamp, row = self.results.get(key,(float('-inf'),None))
                age = monotonic()-stamp
                if age >= 60 and key not in self.pending and len(self.pending)<3:
                    self.pending.add(key)
                    Thread(target=self._poll,args=(key,source),daemon=True).start()
                item = row if age < 90 else dict(status='loading',metrics={},apps=[])
                items.append(dict(item,id=key,name=source['name'],kind=source['type'],link=source.get('link')))
        return items
