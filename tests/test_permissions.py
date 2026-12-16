"""Exercise the public and authenticated surface of a disposable local installation."""
from http.client import HTTPConnection
import json
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile
from threading import Thread
import unittest

from http.server import BaseHTTPRequestHandler, HTTPServer
from src.access import Access


class PermissionTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder = Path(tmp.name)
        self.auth = Access(folder/'access')
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            self.port = sock.getsockname()[1]
        self.base = f'http://127.0.0.1:{self.port}'
        self.cookie = ''
        proc = subprocess.Popen([sys.executable, 'server.py', '--setup', '--port', str(self.port),
                                 '--access-dir', str(folder/'access'), '--profile-dir', str(folder/'profile')],
                                cwd=Path(__file__).resolve().parents[1], stdout=subprocess.PIPE, text=True)
        self.addCleanup(proc.stdout.close)
        self.addCleanup(proc.wait, timeout=10)
        self.addCleanup(proc.terminate)
        # The server flushes its startup line after binding the socket. On macOS
        # a connection made before that point can time out instead of refusing.
        lines = []
        reader = Thread(target=lambda: lines.append(proc.stdout.readline()), daemon=True)
        reader.start()
        reader.join(timeout=90)
        self.assertFalse(reader.is_alive(), 'Server did not report readiness within 90 seconds')
        self.assertIn(self.base, lines[0], 'Server exited before binding its socket')
        self.request('/mark.svg', 200)

    def request(self, path, expected, payload=None, kind='access', origin=None):
        conn = HTTPConnection('127.0.0.1', self.port, timeout=10)
        try:
            headers = {'Content-Type':'application/json', 'Origin':origin or self.base,
                       'X-Home-Ops':kind, 'Cookie':self.cookie}
            body = json.dumps(payload) if payload is not None else None
            conn.request('POST' if body else 'GET', path, body, headers)
            reply = conn.getresponse()
            self.assertEqual(reply.status, expected, path)
            cookie = reply.getheader('Set-Cookie')
            if cookie:
                self.assertTrue('HttpOnly' in cookie and 'SameSite=Strict' in cookie)
                self.cookie = cookie.partition(';')[0]
            return reply.read()
        finally:
            conn.close()

    def test_guest_boundary(self):
        def private():
            for path in ('/custom.js','/api/telemetry','/api/catalog','/api/weather',
                         '/api/profile','/api/background','/api/release','/api/export'):
                self.request(path, 401)
            self.request('/api/profile', 401, {}, 'profile')
            self.request('/api/background', 401, {}, 'photo')
            self.request('/api/wallpapers', 401, {'op':'count'}, 'wallpapers')
            self.request('/api/discovery', 401, kind='discovery')
            self.request('/api/restore', 401, {}, 'backup')
            self.request('/api/undo', 401, {}, 'backup')
            self.request('/api/connections',401,kind='connections')
            self.request('/api/connections',401,{},'connections')
            for op in ('edit','details','share','preview','password','revoke','revoke-one','devices','check'):
                self.request('/api/access/'+op, 401, {})
        private()
        password = secrets.token_urlsafe()
        claim = dict(code=self.auth.issue(False),password=password)
        self.request('/api/access/pair',403,claim,origin='https://example.org')
        self.request('/api/access/pair',200,claim)
        owner = self.cookie
        catalog = json.loads(self.request('/api/connections',200,kind='connections'))
        example = dict(name='Movies',url='https://example.org',type='jellyfin')
        add = dict(op='add',source=example,revision=catalog['revision'],credential='sample-key')
        class Fixture(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response_only(200)
                self.end_headers()
                self.wfile.write(b'[]')

        with HTTPServer(('127.0.0.1', 0), Fixture) as fixture:
            Thread(target=fixture.handle_request, daemon=True).start()
            example['url'] = f'http://127.0.0.1:{fixture.server_port}'
            response = self.request('/api/connections',200,dict(add,op='test'),'connections')
            self.assertEqual(json.loads(response), {'status':'reachable'})
        self.request('/api/connections',200,add,'connections')
        self.request('/api/connections',409,add,'connections')
        self.assertNotIn(b'sample-key',self.request('/api/connections',200,kind='connections'))
        self.assertNotIn(b'sample-key',self.request('/api/export',200,kind='backup'))
        self.request('/custom.js',200)
        self.request('/api/telemetry',200)
        self.request('/api/profile',200,kind='profile')
        self.request('/api/profile',403,{},'profile','https://example.org')
        self.request('/api/access/pair',403,claim)
        self.request('/api/access/logout',200,{})
        self.cookie = owner
        private()
        self.assertEqual(json.loads(self.request('/api/guest',200))['apps'], [])

    def test_agent_api(self):
        from collect import destination, send
        self.request('/api/hosts',401,kind='hosts')
        self.request('/agent.py',401)
        self.request('/api/hosts',401,{},'hosts')
        self.request('/api/access/pair',200,dict(code=self.auth.issue(False),password=secrets.token_urlsafe()))
        self.request('/agent.py',200)
        catalog = json.loads(self.request('/api/hosts',200,kind='hosts'))
        change = dict(op='add',name='Workshop',revision=catalog['revision'])
        result = json.loads(self.request('/api/hosts',200,change,'hosts'))
        self.request('/api/hosts',409,change,'hosts')
        sample = dict(cpu=9,ram=40,disk=50,uptime=180,rx=5,tx=10)
        self.request('/api/agent',403,sample)
        send(destination(self.base),result['token'],sample)
        data = json.loads(self.request('/api/telemetry',200))
        self.assertEqual(data['hosts'][result['id']]['ram'],40)
        self.assertNotIn(result['token'],json.dumps(data))
        self.assertNotIn(result['token'].encode(),self.request('/api/export',200,kind='backup'))
