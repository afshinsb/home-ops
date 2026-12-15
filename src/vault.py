"""Authenticated storage for UI integrations. No key is needed for keyless sources."""
import base64
import json
import os
from pathlib import Path
import secrets

from src.profile_store import replace_file


class VaultError(Exception):
    pass


def cipher(store, create):
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError:
        raise VaultError('Install cryptography to use saved service credentials.') from None
    external = os.getenv('HOME_OPS_KEY_FILE')
    path = Path(external) if external else store.with_suffix('.key')
    try:
        if create and not external and not path.exists():
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'wb') as out:
                out.write(secrets.token_bytes(32))
                out.flush()
                os.fsync(out.fileno())
        key = path.read_bytes()
        if len(key) != 32:
            raise ValueError()
        return AESGCM(key)
    except (ValueError, OSError):
        raise VaultError('Check the 32-byte integration key and its file permissions.') from None


def save(store, rows):
    data = json.dumps(rows).encode()
    if any(row['credential'] for row in rows):
        nonce = secrets.token_bytes(12)
        sealed = cipher(store, True).encrypt(nonce, data, b'home-ops/connections/1')
        data = json.dumps({'sealed_v1': base64.b64encode(nonce + sealed).decode()}).encode()
    replace_file(store, data)


def load(store):
    data = json.loads(store.read_bytes())
    if isinstance(data, list):
        return data, any(isinstance(r, dict) and r.get('credential') for r in data)
    if not isinstance(data, dict) or set(data) != {'sealed_v1'}:
        raise VaultError('Unrecognized service configuration.')
    aes = cipher(store, False)
    from cryptography.exceptions import InvalidTag
    try:
        raw = base64.b64decode(data['sealed_v1'], validate=True)
        return json.loads(aes.decrypt(raw[:12], raw[12:], b'home-ops/connections/1')), False
    except (InvalidTag, TypeError, ValueError):
        raise VaultError('Cannot verify service data. Restore the matching key and configuration.') from None
