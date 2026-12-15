import json
from pathlib import Path
import socket
import subprocess
import sys
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, build_opener

from server import VERSION


class StartupTest(unittest.TestCase):
    def test_demo(self):
        root = Path(__file__).resolve().parents[1]
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        base = f'http://127.0.0.1:{port}'
        client = build_opener(ProxyHandler({}))
        proc = subprocess.Popen([sys.executable, 'server.py', '--demo', '--port', str(port)], cwd=root)
        try:
            for _ in range(100):
                self.assertIsNone(proc.poll())
                try:
                    with client.open(base, timeout=3) as response:
                        self.assertIn(b'HOME OPS', response.read())
                    break
                except URLError:
                    time.sleep(0.1)
            else:
                self.fail('Server did not start')
            with client.open(base+'/custom.js', timeout=3) as response:
                self.assertIn(VERSION, response.read().decode('utf-8'))
            with client.open(base+'/api/telemetry', timeout=3) as response:
                self.assertTrue(json.load(response)['hosts'])
            with self.assertRaises(HTTPError) as error:
                client.open(base+'/local/catalog.json', timeout=3)
            self.assertEqual(error.exception.code, 404)
            error.exception.close()
        finally:
            proc.terminate()
            proc.wait(timeout=10)
