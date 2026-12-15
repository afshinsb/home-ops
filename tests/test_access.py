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
        config = {'groups': [{'services': [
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
            self.action('share', grants={key:'link'})
        self.action('share', grants={key:'link'}, current=self.password)
        self.assertEqual(guest(), [dict(name='One', href=self.url)])
        self.action('share', grants={key:'status'}, current=self.password)
        self.assertEqual(guest(), [dict(name='One', href=self.url, status='healthy')])
        self.layout = {'hidden':['one']}
        self.assertEqual(guest(), [])
        self.layout = {'edits':{'one':{'href':'https://example.org/new'}}}
        self.assertEqual(guest(), [])
        with self.assertRaises(ValueError):
            self.action('share', grants={key:'link'}, current=self.password)
        self.layout = {}
        self.action('share', grants={})
        self.assertEqual(guest(), [])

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
