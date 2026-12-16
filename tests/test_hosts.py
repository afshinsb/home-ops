import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from collect import destination
from src.hosts import Hosts, STALE
from src.integrations import discover, validate_source
from src.profile_store import Profile

SAMPLE = dict(cpu=20.4, ram=34, disk=13, uptime=400, rx=20, tx=10)


class AgentTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name)/'agents.json'
        self.fixed = [dict(id='local',name='Local')]
        self.store = Hosts(self.path,self.fixed)

    def update(self, op, **changes):
        return self.store.change(dict(op=op,revision=self.store.revision,**changes))

    def test_registration_and_restart(self):
        record = self.update('add',name='Workshop',role='Linux')
        self.assertNotIn(record['token'], self.path.read_text())
        self.assertNotIn('digest',json.dumps(self.store.catalog()))
        self.assertNotIn('token',json.dumps(self.store.catalog()))
        self.store = Hosts(self.path,self.fixed)
        self.assertTrue(self.store.submit(record['token'],SAMPLE))
        self.update('edit',id=record['id'],name='Lab')
        data = {'hosts':{'local':{'cpu':50}}}
        self.store.merge(data)
        self.assertEqual(data['managedHosts'][0]['name'],'Lab')
        self.assertEqual(data['hosts']['local']['cpu'],50)
        self.assertEqual(data['hosts'][record['id']]['cpu'],20.4)
        self.assertNotIn(record['token'],json.dumps(data))

    def test_discovery_rotation(self):
        record = self.update('add',name='Lab')
        apps = [dict(name='Media',href='https://media.example.org/',kind='docker')]
        self.assertTrue(self.store.submit(record['token'],dict(SAMPLE,suggestions=apps)))
        self.assertEqual(self.store.suggestions(),apps)
        self.update('rotate',id=record['id'])
        self.assertEqual(self.store.suggestions(),[])

    def test_revoke_and_remove(self):
        record = self.update('add',name='Workshop')
        other = self.update('add',name='Garden')
        self.assertTrue(self.store.submit(record['token'],SAMPLE))
        replacement = self.update('rotate',id=record['id'])
        self.assertFalse(self.store.submit(record['token'],SAMPLE))
        self.assertTrue(self.store.submit(replacement['token'],SAMPLE))
        self.update('remove',id=record['id'])
        self.assertFalse(self.store.submit(replacement['token'],SAMPLE))
        self.assertTrue(self.store.submit(other['token'],SAMPLE))
        self.assertEqual(len(self.store.catalog()['hosts']),1)

    def test_waiting_fresh_and_stale(self):
        record = self.update('add',name='Lab')
        data = {}
        self.store.merge(data)
        self.assertEqual(data['hosts'][record['id']]['status'],'unknown')
        with patch('src.hosts.monotonic',return_value=10):
            self.store.submit(record['token'],SAMPLE)
            self.store.merge(data)
            self.assertEqual(data['hosts'][record['id']]['status'],'running')
        with patch('src.hosts.monotonic',return_value=11+STALE):
            self.store.merge(data)
            row = data['hosts'][record['id']]
            self.assertEqual(row['status'],'offline')
            self.assertNotIn('cpu',row)
            self.assertIn('lastSeen',row)

    def test_strict_sample_schema(self):
        token = self.update('add',name='Lab')['token']
        for bad in [None,{},dict(SAMPLE,cpu=101),dict(SAMPLE,disk=-1),
                    dict(SAMPLE,rx=float('nan')),dict(SAMPLE,tx=True),
                    dict(SAMPLE,name='Extra'),dict(SAMPLE,ram='52')]:
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                self.store.submit(token,bad)

    def test_conflicts_and_host_limit(self):
        old = self.store.revision
        for i in range(64):
            self.update('add',name=f'Lab {i}')
        self.assertIsNone(self.store.change(dict(op='add',name='Lab',revision=old)))
        with self.assertRaises(ValueError):
            self.update('add',name='Overflow')
        self.assertEqual(len(self.store.catalog()['hosts']),64)

    def test_names_and_catalog_ownership(self):
        self.update('add',name='Main')
        for name in ['local',' main ','  ','a'*61,'x\ny']:
            with self.assertRaises(ValueError):
                self.update('add',name=name)
        with self.assertRaises(ValueError):
            self.update('remove',id='local')

    def test_destination(self):
        self.assertEqual(destination('http://127.0.0.1:8080').port,8080)
        self.assertEqual(destination('https://lab.example.org/').hostname,'lab.example.org')
        for url in ['http://lab.example.org','https://test@example.org','https://example.org/path','file:///tmp']:
            with self.assertRaises(ValueError):
                destination(url)

    def test_layout_round_trip(self):
        store = Profile(self.path.parent,None)
        prefs = dict(panelOrder=['services','summary','reports','memory','hosts'],
                     panelWidths={'hosts':'full'}, hidden=['memory'])
        store.update(dict(section='preferences',value=prefs,revision=0))
        export = store.export()
        self.update('add',name='Lab')
        self.assertEqual(store.export(),export)
        store.restore(export)
        self.assertEqual(store.read()['preferences']['value'],prefs)
        for invalid in [dict(panelOrder=['services']*5),dict(panelWidths={'hosts':'five'})]:
            with self.assertRaises(ValueError):
                store.restore(dict(format='home-ops/1',sections={'preferences':invalid}))


class DiscoveryTest(unittest.TestCase):
    def test_opt_in(self):
        source = dict(type='docker',id='lab',name='Lab',url='https://docker.example.org')
        port = dict(PrivatePort=8080,PublicPort=8010,Type='tcp')
        app = dict(State='running',Names=['/notes'],Ports=[port,port,dict(port,Type='udp')])
        self.assertEqual(discover(source,[app]),[])
        source['webOrigin']='https://apps.example.org'
        validate_source(source)
        rows = [app,dict(app,State='exited'),dict(app,Labels={'homeops.hide':'true'}),
                dict(app,Labels={'homepage.href':'https://notes.example.org/'})]
        self.assertEqual([r['href'] for r in discover(source,rows)],
                         ['https://apps.example.org:8010/','https://notes.example.org/'])
        for bad in ['https://example.org/path','https://example.org:8080']:
            with self.assertRaises(ValueError):
                validate_source(dict(source,webOrigin=bad))
