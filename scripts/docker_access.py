"""CI only. Exercise a disposable first-run container without printing credentials."""
import json
import os
from pathlib import Path
import secrets
import sys
from urllib.request import build_opener, Request, HTTPCookieProcessor
from src.access import Access

base = 'http://127.0.0.1:8080'
client = build_opener(HTTPCookieProcessor())
mode = sys.argv[1]


def call(path, data=None, kind='access'):
    request = Request(base+path, None if data is None else json.dumps(data).encode(),
                      headers={'Origin':base, 'Content-Type':'application/json', 'X-Home-Ops':kind})
    with client.open(request, timeout=12) as response:
        return json.load(response)


if mode == 'restart':
    assert call('/api/guest')['paired']
    profile = json.loads(Path('/data/local-studio/profile.json').read_bytes())
    assert profile['preferences']['value']['theme'] == 'paper'
else:
    assert mode in ('classic', 'setup') and not call('/api/guest')['paired']
    account = Access(Path(os.environ['HOME_OPS_ACCESS_DIR']))
    call('/api/access/pair', dict(code=account.issue(False), password=secrets.token_urlsafe(24)))
    if mode == 'classic':
        assert call('/api/catalog')['hosts'][0]['id'] == 'local'
    else:
        change = dict(section='preferences', value={'theme':'paper'}, revision=0)
        assert call('/api/profile', change, 'profile')['revision'] == 1
        assert call('/api/profile', kind='profile')['preferences']['value']['theme'] == 'paper'
    call('/api/access/logout', {})
