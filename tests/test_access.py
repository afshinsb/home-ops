from pathlib import Path
import secrets
import tempfile
import unittest
from unittest.mock import patch

from src.access import Access, Denied, shareable


class AccessTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.auth = Access(self.folder)
        self.password = secrets.token_urlsafe(20)
        self.token = ''
        self.url = 'https://example.org/app'
        self.layout = {}

    def links(self):
        config = {'groups': [{'category': 'tools', 'services': [
            dict(id='one', name='One', href=self.url, description='private'),
            dict(id='two', name='Two', href='https://example.org/other'),
            dict(id='three', name='Three', href='https://example.org/?private'),
        ]}]}
        return shareable(config, self.layout)

    def action(self, op, **data):
        return self.auth.action(op, data, self.token, self.links)

    def pair(self):
        code = self.auth.issue(False)
        _, self.token = self.action('pair', code=code, password=self.password)
        self.assertTrue(self.auth.signed_in(self.token))
        self.assertFalse(self.auth.pair_file.exists())

    def test_first_run_and_expiry(self):
        with self.assertRaises(Denied):
            self.action('details')
        code = self.auth.issue(False)
        with self.assertRaises(ValueError):
            self.action('pair', code=code, password='short')
        with patch('src.access.time.time', return_value=10**12), self.assertRaises(Denied):
            self.action('pair', code=code, password=self.password)
        self.pair()
        with self.assertRaises(ValueError):
            self.auth.issue(False)
        with self.assertRaises(Denied):
            self.action('pair', code=code, password=self.password)
        stored = self.auth.file.read_text()
        self.assertFalse(self.password in stored or self.token in stored)
        self.assertFalse(Access(self.folder).signed_in(self.token))

    def test_edit_timeout_and_idle_timeout(self):
        self.pair()
        self.assertTrue(self.auth.can_edit(self.token))
        session = next(iter(self.auth.sessions.values()))
        session['verified'] -= 901
        self.assertFalse(self.auth.can_edit(self.token))
        self.assertTrue(self.action('edit', current=self.password)[0]['allowed'])
        session['active'] -= 1801
        self.assertFalse(self.auth.signed_in(self.token))

    def test_absolute_timeout_and_logout(self):
        self.pair()
        next(iter(self.auth.sessions.values()))['start'] -= 43201
        self.assertFalse(self.auth.signed_in(self.token))
        _, self.token = self.action('login', password=self.password)
        self.action('logout')
        self.assertFalse(self.auth.signed_in(self.token))

    def test_guest_data_is_minimal_and_bound_to_destination(self):
        self.pair()
        data = lambda: dict(apps={'one':dict(status='healthy', probe='private')}, hosts={'private':{}})
        guest = lambda: self.auth.guest(self.links, data)
        self.assertEqual(guest(), [])
        self.assertEqual(len(self.links()), 2)
        key = next(iter(self.links()))
        with self.assertRaises(Denied):
            self.action('share', revision=self.action('details')[0]['revision'], grants={key:'link'})
        self.action('share', revision=self.action('details')[0]['revision'], grants={key:'link'}, current=self.password)
        self.assertEqual(guest(), [dict(name='One', href=self.url)])
        self.action('share', revision=self.action('details')[0]['revision'], grants={key:'status'}, current=self.password)
        self.assertEqual(guest(), [dict(name='One', href=self.url, status='healthy')])
        self.layout = {'hidden':['one']}
        self.assertEqual(guest(), [])
        self.layout = {'edits':{'one':{'href':'https://example.org/new'}}}
        self.assertEqual(guest(), [])
        with self.assertRaises(ValueError):
            self.action('share', revision=self.action('details')[0]['revision'], grants={key:'link'}, current=self.password)
        self.layout = {}
        self.action('share', revision=self.action('details')[0]['revision'], grants={})
        self.assertEqual(guest(), [])

    def test_preview_and_stale_writes(self):
        self.pair()
        details, _ = self.action('details')
        self.assertEqual(details['apps'][0]['category'], 'Tools')
        grants = {details['apps'][0]['id']: 'status'}
        change = dict(revision=details['revision'], grants=grants)

        def readings():
            return {'apps': {'one': {'status': 'healthy', 'probe': 'private'}}}

        preview, _ = self.auth.action('preview', change, self.token, self.links, readings=readings)
        self.assertEqual(self.auth.guest(self.links, readings), [])
        self.action('share', current=self.password, **change)
        self.assertEqual(preview['apps'], self.auth.guest(self.links, readings))
        for op in ('share', 'preview'):
            with self.assertRaises(Denied) as error:
                self.action(op, revision=details['revision'], grants={})
            self.assertEqual(error.exception.status, 409)
        self.assertTrue(self.auth.guest(self.links, readings))

    def test_individual_revocation(self):
        self.pair()
        _, other = self.auth.action('login', dict(password=self.password), '', self.links,
                                    agent='Firefox/123 Linux')
        me, peer = self.action('devices')[0]['devices']
        self.assertTrue(me['current'])
        self.assertFalse(peer['current'])
        self.assertEqual(peer['device'], 'Firefox on Linux')
        self.assertNotIn(other, str(peer))
        with self.assertRaises(Denied):
            self.action('revoke-one', id=me['id'])
        self.action('revoke-one', id=peer['id'])
        self.assertTrue(self.auth.signed_in(self.token))
        self.assertFalse(self.auth.signed_in(other))
        with self.assertRaises(Denied):
            self.action('revoke-one', id=peer['id'])

    def test_revoke_change_and_recovery(self):
        self.pair()
        _, other = self.action('login', password=self.password)
        self.action('revoke')
        self.assertFalse(self.auth.signed_in(other))
        old = self.token
        _, self.token = self.action('password', current=self.password, password=secrets.token_urlsafe())
        self.assertFalse(self.auth.signed_in(old))
        with self.assertRaises(Denied):
            self.action('login', password=self.password)
        code = self.auth.issue(True)
        self.action('pair', code=code, password=secrets.token_urlsafe())
        self.assertFalse(self.auth.signed_in(self.token))
        self.assertFalse(self.auth.owner['grants'])

    def test_throttling(self):
        for _ in range(5):
            with self.assertRaises(Denied):
                self.action('login')
        with self.assertRaises(Denied) as result:
            self.action('login')
        self.assertEqual(result.exception.status, 429)
