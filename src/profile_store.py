"""One optional shared dashboard profile per trusted installation."""
import json
import os
import re
import tempfile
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
        require(data.keys() <= set(('manualTransparency windowTransparency windowPhoto surface photoMode '
                'monochrome strength blur theme typeface accentFamily shape iconSize spacingX spacingY '
                'contentWidth dots start launcher labels hidden newTabs spacing density accent accentByTheme showUp').split()))
        for key, value in data.items():
            if key == 'hidden':
                require(isinstance(value, list) and all(map(identifier, value)))
            elif key in ('dots', 'accentByTheme'):
                require(isinstance(value, dict) and all(identifier(k) and
                        (type(v) is bool or identifier(v)) for k, v in value.items()))
            else:
                require(type(value) in (int, bool) or identifier(value))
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

    def background(self, mode, day, preferred=None):
        require(mode in ('fixed','daily','shuffle') and re.fullmatch('[0-9]{1,6}', day))
        with self.photo_lock:
            if self.photo and (mode == 'fixed' or (mode == 'daily' and self.photo['day'] == day)):
                return self.photo['id'], self.image.read_bytes().split(b'\n', 1)[1]
            photo_id, body = self.provider(self.photo.get('id'), preferred if not self.photo else None)
            meta = dict(id=photo_id, day=day)
            replace_file(self.image, json.dumps(meta).encode()+b'\n'+body)
            self.photo = meta
            return photo_id, body


def read_change(handler):
    require(handler.headers.get_content_type() == 'application/json')
    require(not handler.headers.get('Transfer-Encoding'))
    size = int(handler.headers.get('Content-Length', '0'))
    require(0 < size <= 128 * 1024)
    handler.connection.settimeout(5)
    return json.loads(handler.rfile.read(size).decode('utf-8'))


def same_origin(handler):
    origin = handler.headers.get('Origin', '')
    host = handler.headers.get('Host', '')
    return (handler.headers.get('Sec-Fetch-Site', 'same-origin') == 'same-origin'
            and origin in ('https://' + host, 'http://' + host))


def photo_request(handler):
    return (handler.headers.get('X-Photo-Mode', ''), handler.headers.get('X-Photo-Day', ''),
            handler.headers.get('X-Preferred-Photo', ''))
