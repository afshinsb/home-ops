"""Validate administrator-supplied suggestions. Never contact discovered destinations."""
import json
import time
from urllib.parse import urlsplit


def reviewed(rows, limit=96):
    if not isinstance(rows, list) or len(rows)>limit:
        raise ValueError('Invalid discovery list')
    result = []
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Invalid suggestion')
        name, href = row.get('name'), row.get('href')
        if not (isinstance(name,str) and name.strip() and name.isprintable() and len(name)<=60
                and isinstance(href,str) and len(href)<=1024 and href.isascii()
                and href.isprintable() and not any(c in href for c in (' ', '?', '#', '\\'))):
            raise ValueError('Invalid link')
        url = urlsplit(href)
        if url.scheme not in ('https','http') or not url.hostname or url.username is not None or url.port==0:
            raise ValueError('Invalid address')
        result.append(dict(name=name.strip(),href=href,kind='docker' if row.get('kind')=='docker' else 'service'))
    return result


def inventory(path):
    try:
        if not path.is_file():
            return dict(status='absent',apps=[])
        if time.time()-path.stat().st_mtime>300:
            return dict(status='stale',apps=[])
        with path.open('rb') as stream:
            body=stream.read(131073)
        if len(body)>131072:
            raise ValueError()
        return dict(status='ready',apps=reviewed(json.loads(body)))
    except (OSError, ValueError, RecursionError):
        return dict(status='invalid',apps=[])
