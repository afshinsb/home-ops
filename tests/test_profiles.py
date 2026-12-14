import tempfile
import unittest
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from src.profile_store import Profile, same_origin


class ProfileTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.count = 0
        self.store = Profile(self.root, self.provider)

    def provider(self, previous, preferred):
        self.count += 1
        return preferred or str(self.count), bytes([self.count, 10, 20])

    def test_stable_rotation(self):
        first = self.store.background('daily', '20000', '42')
        self.assertEqual(first[0], '42')
        reopened = Profile(self.root, self.provider)
        self.assertEqual(first, reopened.background('daily', '20000'))
        self.assertEqual(first, reopened.background('fixed', '20001'))
        second = reopened.background('daily', '20001')
        self.assertNotEqual(first, second)
        self.assertNotEqual(second, reopened.background('shuffle', '20001'))
        self.assertEqual(self.count, 3)

    def test_simultaneous_load(self):
        with ThreadPoolExecutor(4) as pool:
            results = list(pool.map(lambda _: self.store.background('daily', '20000'), range(8)))
        self.assertEqual(len(set(results)), 1)
        self.assertEqual(self.count, 1)

    def test_independent_revisions(self):
        change = dict(section='preferences', revision=0, value={'theme':'paper'})
        self.assertEqual(self.store.update(change)['revision'], 1)
        self.assertIsNone(self.store.update(change))
        layout = dict(groups=[dict(id='media', name='Media', icon='film', items=['Cinema'])],
                      edits={'Cinema':dict(name='TV')}, hidden=[])
        self.store.update(dict(section='launcher', revision=0, value=layout))
        disk = Profile(self.root, self.provider).read()
        self.assertEqual(disk['preferences']['value']['theme'], 'paper')
        self.assertEqual(disk['launcher']['value'], layout)

    def test_validation(self):
        for value in ({'theme':[]}, {'hidden':'oops'}, {'bad':True}):
            with self.assertRaises(ValueError):
                self.store.update(dict(section='preferences', revision=0, value=value))
        for href in ('javascript:void(0)', 'https://user@example.org'):
            layout = dict(groups=[dict(id='g', name='A', icon='film', items=['a'])],
                          edits={'a':dict(href=href)}, hidden=[])
            with self.assertRaises(ValueError):
                self.store.update(dict(section='launcher', revision=0, value=layout))
        self.assertFalse(self.store.file.exists())

    def test_origin(self):
        self.headers = {'Host':'localhost:8080', 'Origin':'http://localhost:8080'}
        self.assertTrue(same_origin(self))
        self.headers['Origin'] = 'https://other.example'
        self.assertFalse(same_origin(self))
