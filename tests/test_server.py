import json
import tempfile
import unittest
from datetime import datetime, timezone, timedelta
from pathlib import Path

import collect
import server


class DashboardTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / 'test.json'

    def save(self, **data):
        self.path.write_text(json.dumps(data))
        return self.path

    def test_snapshot_age(self):
        now = datetime.now(timezone.utc)
        for seconds in (-300, 121, 0):
            stamp = (now - timedelta(seconds=seconds)).isoformat()
            result = server.snapshot(self.save(collectedAt=stamp, extra='discard'))
            self.assertEqual(result, {} if seconds else {'collectedAt': stamp})

    def test_missing_and_invalid(self):
        self.assertEqual(server.snapshot(self.path), {})
        self.path.write_text('{')
        self.assertEqual(server.snapshot(self.path), {})
        self.assertEqual(server.snapshot(self.save(hosts={'test': None}), True), {})

    def test_catalog(self):
        item = dict(id='test', name='Test', extra='discard')
        for url in ['file:///example', 'javascript:void(0)', 'https://name@localhost/', 'https://example.org/']:
            item['href'] = url
            self.save(groups=[dict(category='tools', services=[item])])
            if url == 'https://example.org/':
                self.assertNotIn('extra', server.catalog(self.path)['groups'][0]['services'][0])
            else:
                with self.assertRaises(ValueError):
                    server.catalog(self.path)

    def test_examples(self):
        examples = server.ROOT / 'examples'
        data = server.snapshot(examples/'telemetry.json', demo=True)
        config = server.catalog(examples/'catalog.json')
        self.assertEqual(set(data['hosts']), {h['id'] for h in config['hosts']})
        self.assertEqual(set(data['apps']), {a['id'] for g in config['groups'] for a in g['services']})
        self.assertEqual(server.catalog(examples/'starter.json')['hosts'][0]['id'], 'local')

    def test_protect_existing_feed(self):
        with self.assertRaises(SystemExit):
            collect.write({}, self.save(producer='custom'))
        self.assertEqual(json.loads(self.path.read_text()), {'producer': 'custom'})

    def test_offline_wallpaper(self):
        key, svg = server.studio(None)
        self.assertIn(b'<svg', svg)
        self.assertNotEqual(server.studio(key)[0], key)
