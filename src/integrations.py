"""Optional read-only integrations. Only the operator can supply network targets."""
import base64
from http.client import HTTPConnection, HTTPSConnection, HTTPException
import json
from math import isfinite
import os
import re
from threading import Lock, Thread
from time import monotonic
from urllib.parse import urlsplit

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
    'json': '',
}
HEADERS = {'sonarr':'X-Api-Key', 'radarr':'X-Api-Key', 'plex':'X-Plex-Token',
           'jellyfin':'X-Emby-Token', 'pihole':'X-FTL-SID'}


def address(value):
    require(isinstance(value, str) and len(value) <= 1024 and value.isascii()
            and all(ord(c) > 32 and ord(c) != 127 for c in value)
            and not any(c in value for c in ('?', '#', '\\')))
    url = urlsplit(value)
    require(url.scheme in ('http', 'https') and url.hostname and url.username is None and url.port != 0)
    return url


def validate_source(item):
    require(isinstance(item, dict) and item.keys() <= {'id','name','type','url','link','fields'})
    require(identifier(item['id']) and re.fullmatch('[a-z][a-z0-9_]{0,31}',item['id']))
    require(item['type'] in PATHS and isinstance(item['name'],str) and 0 < len(item['name']) <= 60)
    address(item['url'])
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
    secret = os.getenv('HOME_OPS_KEY_'+source['id'].upper())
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
    elif kind == 'jellyfin':
        require(isinstance(data,list))
        values = {'Playing':sum(bool(x.get('NowPlayingItem')) for x in data),'Sessions':len(data)}
    elif kind == 'plex':
        values = {'Streams':data['MediaContainer']['size']}
    elif kind == 'pihole':
        values = {'Queries':data['queries']['total'],'Blocked':data['queries']['blocked']}
    elif kind == 'adguard':
        values = {'Queries':data['num_dns_queries'],'Blocked':data['num_blocked_filtering']}
    elif kind in ('sonarr','radarr'):
        values = {'Queue':data['totalRecords']}
    elif kind == 'qbittorrent':
        values = {'Down B/s':data['dl_info_speed'],'Up B/s':data['up_info_speed']}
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


def discover(source, rows):
    apps = []
    if source.get('link'):
        apps.append(dict(name=source['name'], href=source['link'], kind=source['type']))
    if source['type']=='docker':
        for row in rows:
            labels = row.get('Labels') or {}
            if not isinstance(labels,dict) or 'homeops.url' not in labels:
                continue
            link = labels['homeops.url']
            try:
                address(link)
            except ValueError:
                continue
            name = labels.get('homeops.name') or labels.get('com.docker.compose.service') or 'Container'
            if isinstance(name,str):
                apps.append(dict(name=name[:60],href=link,kind='docker'))
            if len(apps) >= 32:
                break
    return apps


class Integrations:
    def __init__(self, sources):
        require(isinstance(sources,list) and len(sources)<=24)
        self.sources = {}
        for source in sources:
            validate_source(source)
            require(source['id'] not in self.sources)
            self.sources[source['id']] = source
        self.results = {}
        self.pending = set()
        self.lock = Lock()

    def _poll(self, key):
        source = self.sources[key]
        result = dict(status='offline', metrics={}, apps=[])
        try:
            raw = request(source)
            result = dict(status='reachable',metrics=metrics(source,raw),apps=discover(source,raw))
        except HTTPException as error:
            if str(error) in ('HTTP 401','HTTP 403'):
                result['status'] = 'unauthorized'
            else:
                result['status'] = 'degraded'
        except OSError:
            pass
        except (ValueError, KeyError, TypeError, AttributeError, OverflowError, RecursionError):
            result['status'] = 'invalid'
        finally:
            with self.lock:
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
                    Thread(target=self._poll,args=(key,),daemon=True).start()
                item = row if age < 90 else dict(status='loading',metrics={},apps=[])
                items.append(dict(item,id=key,name=source['name'],kind=source['type'],link=source.get('link')))
        return items
