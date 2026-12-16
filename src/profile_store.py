"""One optional shared dashboard profile per trusted installation."""
import json
import os
import re
import secrets
import tempfile
from http.client import HTTPException
from threading import Lock
from urllib.parse import urlsplit


def require(ok):
    if not ok:
        raise ValueError('Invalid profile')


def identifier(value):
    return isinstance(value, str) and re.fullmatch(r'[a-zA-Z0-9_.-]{1,150}', value) and value not in (
        '__proto__', 'prototype', 'constructor')


def app_id(value):
    return isinstance(value, str) and identifier(value.replace(' ', '_'))


def validate(section, data):
    require(isinstance(data, dict))
    if section == 'preferences':
        require(data.keys() <= set(('showWeather manualTransparency windowTransparency windowPhoto surface photoMode '
                'monochrome strength blur theme typeface accentFamily shape iconSize spacingX spacingY '
                'contentWidth dots start launcher labels hidden panelOrder panelWidths newTabs spacing density accent accentByTheme showUp').split()))
        for key, value in data.items():
            if key in ('panelOrder','panelWidths'):
                allowed = {'hosts','reports','memory','services','summary'}
                if key == 'panelOrder':
                    require(isinstance(value,list) and len(value)==len(allowed) and set(value)==allowed)
                else:
                    require(isinstance(value,dict) and set(value)<=allowed and
                            all(width in ('auto','half','full') for width in value.values()))
            elif key == 'hidden':
                require(isinstance(value, list) and all(map(identifier, value)))
            elif key in ('dots', 'accentByTheme'):
                require(isinstance(value, dict) and all(identifier(k) and
                        (type(v) is bool or identifier(v)) for k, v in value.items()))
            else:
                require(type(value) in (int, bool) or identifier(value))
    elif section == 'boards':
        require(set(data)=={'items'} and isinstance(data['items'],list) and len(data['items'])<=16)
        used = set()
        for board in data['items']:
            require(isinstance(board,dict) and set(board)=={'id','name','apps','widgets'}
                    and identifier(board['id']) and board['id'] not in used
                    and isinstance(board['name'],str) and 0<len(board['name'].strip())<=40
                    and isinstance(board['apps'],list) and all(map(app_id,board['apps']))
                    and isinstance(board['widgets'],list) and len(board['widgets'])<=16)
            used.add(board['id'])
            for widget in board['widgets']:
                require(isinstance(widget,dict) and set(widget)=={'source','title','text'}
                        and (widget['source']=='' or identifier(widget['source']))
                        and isinstance(widget['title'],str) and len(widget['title'])<=60
                        and isinstance(widget['text'],str) and len(widget['text'])<=280)
    elif section == 'weather':
        require(set(data) == {'places', 'selected'} and isinstance(data['places'], list)
                and type(data['selected']) is int and 0 <= data['selected'] < len(data['places']) <= 5)
        for city in data['places']:
            require(isinstance(city, dict) and city.keys() <= {'name','region','country','lat','lon'}
                    and isinstance(city.get('name'), str)
                    and all(isinstance(city.get(k, ''), str) for k in ('region','country'))
                    and type(city.get('lat')) in (float,int) and abs(city['lat']) <= 90
                    and type(city.get('lon')) in (float,int) and abs(city['lon']) <= 180)
    elif section == 'launcher':
        require(set(data) == {'groups','edits','hidden'} and isinstance(data['groups'], list)
                and 0 < len(data['groups']) <= 150 and isinstance(data['edits'], dict)
                and isinstance(data['hidden'], list) and all(map(app_id, data['hidden'])))
        used = set()
        groups = set()
        for group in data['groups']:
            require(isinstance(group, dict) and set(group) == {'id','name','items','icon'}
                    and identifier(group['id']) and group['id'] not in groups
                    and isinstance(group['name'], str) and identifier(group['icon'])
                    and isinstance(group['items'], list))
            groups.add(group['id'])
            for item in group['items']:
                require(app_id(item) and item not in used)
                used.add(item)
        for key, edit in data['edits'].items():
            require(app_id(key) and isinstance(edit, dict)
                    and edit.keys() <= {'name','description','href','icon','custom'})
            for field in ('name','description','icon'):
                require(isinstance(edit.get(field,''), str))
            if 'icon' in edit:
                require(identifier(edit['icon']))
            if 'custom' in edit:
                require(edit['custom'] is True and isinstance(edit.get('name'), str))
            if edit.get('href') is not None:
                require(isinstance(edit['href'], str))
                url = urlsplit(edit['href'])
                require(url.scheme in ('http','https') and url.hostname and url.username is None)
    else:
        raise ValueError('Unknown section')


def replace_file(path, body):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        tmp = file.name
        try:
            file.write(body)
            file.flush()
            os.fsync(file.fileno())
            file.close()
            os.replace(tmp, path)
        finally:
            if os.path.exists(tmp):
                os.unlink(tmp)


class Profile:
    def __init__(self, directory, provider):
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.file = directory / 'profile.json'
        self.image = directory / 'wallpaper.bin'
        self.provider = provider
        self.studio = None
        self.default_source = "online"
        self.lock = Lock()
        self.photo_lock = Lock()
        self.data = json.loads(self.file.read_bytes()) if self.file.exists() else {}
        self.photo = {}
        if self.image.exists():
            with self.image.open('rb') as source:
                self.photo = json.loads(source.readline())

    def read(self):
        with self.lock:
            return dict(self.data, photo=self.photo)

    def export(self):
        with self.lock:
            return dict(format='home-ops/1', sections={k:v['value'] for k,v in self.data.items()})

    def restore(self, document, undo=False):
        backup = self.file.with_name('previous.json')
        with self.lock:
            if undo:
                document = json.loads(backup.read_bytes())
            require(isinstance(document,dict) and document.get('format')=='home-ops/1')
            sections = document.get('sections')
            require(isinstance(sections,dict) and set(sections) <= {'preferences','launcher','boards','weather'})
            updated = {}
            for key, value in sections.items():
                validate(key,value)
                require(len(json.dumps(value,ensure_ascii=False,allow_nan=False,separators=(',',':')).encode()) <= 128*1024)
                updated[key] = dict(revision=secrets.randbits(48)+1,value=value)
            old = dict(format='home-ops/1', sections={k:v['value'] for k,v in self.data.items()})
            replace_file(backup,json.dumps(old,allow_nan=False).encode())
            replace_file(self.file,json.dumps(updated,allow_nan=False).encode())
            self.data = updated

    def update(self, change):
        require(isinstance(change, dict) and set(change) == {'section','value','revision'})
        key, value = change['section'], change['value']
        validate(key, value)
        with self.lock:
            rev = self.data.get(key, {}).get('revision', 0)
            if change['revision'] != rev:
                return None
            entry = dict(revision=rev+1, value=value)
            updated = dict(self.data, **{key:entry})
            replace_file(self.file, json.dumps(updated, allow_nan=False).encode())
            self.data = updated
            return entry

    def library(self, change):
        import base64
        require(isinstance(change,dict))
        directory = self.file.parent/'wallpapers'
        with self.photo_lock:
            directory.mkdir(mode=0o700,exist_ok=True)
            files = sorted(directory.glob('*.jpg'))
            if change.get('op')=='add':
                require(len(files)<12)
                raw = change['image']
                require(isinstance(raw,str) and len(raw)<=4000000)
                image = base64.b64decode(raw,validate=True)
                require(image.startswith(b'\xff\xd8\xff') and image.endswith(b'\xff\xd9'))
                name = secrets.token_hex(12)+'.jpg'
                replace_file(directory/name,image)
            elif change.get('op')=='clear':
                for path in files:
                    path.unlink()
                if self.photo.get('source')=='personal':
                    self.image.unlink(missing_ok=True)
                    self.photo = {}
            else:
                require(change.get('op')=='count')
            return dict(count=len(list(directory.glob('*.jpg'))))

    def background(self, mode, day, preferred=None, source=''):
        require(mode in ('fixed','daily','shuffle') and re.fullmatch('[0-9]{1,6}', day))
        require(source in ('','online','studio','personal'))
        with self.photo_lock:
            current = self.photo.get('source',self.default_source)
            initial = not source and not self.photo
            source = source or current
            if self.photo and source==current and (mode=='fixed' or (mode=='daily' and self.photo['day']==day)):
                return self.photo['id'], self.image.read_bytes().split(b'\n',1)[1]
            previous = self.photo.get('id') if source==current else None
            if source=='personal':
                files=sorted((self.file.parent/'wallpapers').glob('*.jpg'))
                require(files)
                choices=[f for f in files if f.name!=self.photo.get('file')] or files
                selected=secrets.choice(choices)
                photo_id=str(secrets.randbelow(800000)+100000)
                body=selected.read_bytes()
            elif source=='studio' and self.studio:
                photo_id,body=self.studio(previous)
            else:
                try:
                    photo_id,body=self.provider(previous,preferred if not self.photo else None)
                except (OSError, ValueError, HTTPException):
                    # Do not persist a transient outage as a change of source.
                    if initial and self.studio and source=='online':
                        return self.studio(None)
                    raise
            meta=dict(id=photo_id,day=day,source=source)
            if source=='personal':
                meta['file']=selected.name
            replace_file(self.image,json.dumps(meta).encode()+b'\n'+body)
            self.photo=meta
            return photo_id,body


def read_change(handler, limit=128*1024):
    require(handler.headers.get_content_type() == 'application/json')
    require(not handler.headers.get('Transfer-Encoding'))
    size = int(handler.headers.get('Content-Length', '0'))
    require(0 < size <= limit)
    handler.connection.settimeout(5)
    return json.loads(handler.rfile.read(size).decode('utf-8'))


def same_origin(handler):
    origin = handler.headers.get('Origin', '')
    host = handler.headers.get('Host', '')
    return (handler.headers.get('Sec-Fetch-Site', 'same-origin') == 'same-origin'
            and origin in ('https://' + host, 'http://' + host))


def photo_request(handler):
    return (handler.headers.get('X-Photo-Mode', ''), handler.headers.get('X-Photo-Day', ''),
            handler.headers.get('X-Preferred-Photo', ''), handler.headers.get('X-Wallpaper-Source', ''))
