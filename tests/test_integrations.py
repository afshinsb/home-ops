import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from src.integrations import Integrations, PATHS, address, request
from src.profile_store import Profile


class ConnectorTest(unittest.TestCase):
    def test_read_only_adapters(self):
        cases = {
            'docker': ([{'State':'running','Labels':{'homeops.name':'Cinema','homeops.url':'https://example.org/',
                                                       'extra':'not-for-dashboard'}}], 'Running', 1),
            'proxmox': ({'data':[{'type':'node'},{'type':'qemu','status':'running'}]}, 'Guests', 1),
            'jellyfin': ([{'NowPlayingItem':{'Name':'not-for-dashboard'}}], 'Playing', 1),
            'plex': ({'MediaContainer':{'size':3}}, 'Streams', 3),
            'pihole': ({'queries':{'total':400,'blocked':30}}, 'Blocked', 30),
            'adguard': ({'num_dns_queries':300,'num_blocked_filtering':9}, 'Queries', 300),
            'sonarr': ({'totalRecords':4}, 'Queue', 4),
            'radarr': ({'totalRecords':5}, 'Queue', 5),
            'qbittorrent': ({'dl_info_speed':40,'up_info_speed':16}, 'Down B/s', 40),
            'emby': ([{'NowPlayingItem':{'Id':1}}], 'Playing', 1),
            'lidarr': ({'totalRecords':7}, 'Queue', 7),
            'readarr': ({'totalRecords':3}, 'Queue', 3),
            'prowlarr': ([{'enable':True}], 'Enabled', 1),
            'seerr': ({'total':9,'pending':2}, 'Pending', 2),
            'portainer': ([{'Status':1}], 'Up', 1),
            'homeassistant': ([{'state':'unavailable'}], 'Unavailable', 1),
            'prometheus': ({'data':{'activeTargets':[{'health':'up'}]}}, 'Up', 1),
            'alertmanager': ([{'status':{'state':'active'}}], 'Active', 1),
            'traefik': ([{'status':'enabled'}], 'Enabled', 1),
            'immich': ({'photos':5,'videos':1}, 'Photos', 5),
            'json': ({'stats':{'count':45},'extra':'not-for-dashboard'}, 'Count', 45)
        }
        self.assertEqual(set(cases),set(PATHS))
        for kind,(body,label,value) in cases.items():
            item = dict(id='test',name='Example',type=kind,url='https://example.org/service')
            if kind=='json':
                item['fields']={'Count':'stats.count'}
            monitor = Integrations([item])
            with self.subTest(kind=kind), patch('src.integrations.HTTPSConnection') as client:
                reply = client.return_value.getresponse.return_value
                reply.status = 200
                reply.read.return_value = json.dumps(body).encode()
                monitor._poll('test')
                row = monitor.read()[0]
                self.assertEqual(row['metrics'][label],value)
                self.assertNotIn('not-for-dashboard',json.dumps(row))
                if kind=='docker':
                    self.assertEqual(row['apps'],[dict(name='Cinema',href='https://example.org/',kind='docker')])
                monitor.read()
                client.return_value.request.assert_called_once()
                self.assertEqual(client.return_value.request.call_args.args, ('GET','/service'+PATHS[kind]))

    def test_reject_invalid_configuration(self):
        for link in ['file:///path','http://name@example.org','https://example.org/?query','https://example.org/#frag']:
            with self.assertRaises(ValueError):
                address(link)
        with self.assertRaises(ValueError):
            Integrations([dict(id='bad',name='Bad',url='https://example.org',type='unknown')])
        item = dict(id='test',name='Test',url='http://example.org',type='plex')
        with patch.dict(os.environ,HOME_OPS_KEY_TEST='fixture'), self.assertRaises(ValueError):
            request(item)

    def test_failures_are_isolated(self):
        item = dict(id='test',name='Test',url='https://example.org',type='plex')
        monitor = Integrations([item])
        for body, status in [(TimeoutError(),'offline'),({},'invalid'),({'MediaContainer':{'size':'text'}},'invalid')]:
            with patch('src.integrations.request',side_effect=[body]):
                monitor._poll('test')
                self.assertEqual(monitor.read()[0]['status'],status)
                self.assertFalse(monitor.pending)

    def test_backup_restore_and_undo(self):
        with TemporaryDirectory() as root:
            profile=Profile(Path(root),None)
            board=dict(id='screen',name='Cinema',apps=['movie'],widgets=[dict(title='Tonight',source='',text='Film')])
            profile.update(dict(section='boards',value={'items':[board]},revision=0))
            export=profile.export()
            self.assertEqual(set(export['sections']),{'boards'})
            for invalid in [{'access':{}},{'boards':{'items':[board,board]}},{'launcher':{}}]:
                with self.assertRaises(ValueError):
                    profile.restore({'format':'home-ops/1','sections':invalid})
                self.assertEqual(profile.export(),export)
            profile.restore({'format':'home-ops/1','sections':{'preferences':{'theme':'light'}}})
            self.assertEqual(profile.export()['sections']['preferences']['theme'],'light')
            profile.restore({},undo=True)
            self.assertEqual(profile.export(),export)
            self.assertIsNone(profile.update(dict(section='boards',value={'items':[]},revision=1)))
            self.assertEqual(Profile(Path(root),None).export(),export)


class ServiceManagerTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.store = Path(directory.name) / 'connections.json'
        self.source = dict(name='Library', type='jellyfin', url='https://example.org')
        self.manager = Integrations([], self.store)

    def save(self, op, **data):
        return self.manager.change(dict(op=op, revision=self.manager.revision, **data))

    def test_restart_and_remove(self):
        self.save('add', source=self.source, credential='sample-key')
        self.manager = Integrations([], self.store)
        item, = self.manager.catalog()['items']
        self.assertTrue(item['hasKey'])
        self.assertNotIn('sample-key', json.dumps(item))
        self.save('edit', id=item['id'], source=dict(self.source, name='Movies'))
        self.assertEqual(self.manager.sources[item['id']]['credential'], 'sample-key')
        self.save('remove', id=item['id'])
        self.assertEqual(Integrations([], self.store).catalog()['items'], [])

    def test_no_key_reuse_or_unprotected_transport(self):
        self.save('add', source=self.source, credential='sample-key')
        key, = self.manager.sources
        for changes in [dict(type='plex'), dict(url='https://media.example.org')]:
            with self.assertRaises(ValueError):
                self.save('edit', id=key, source=dict(self.source, **changes))
        with self.assertRaises(ValueError):
            self.save('add', source=dict(self.source, url='http://example.org'), credential='sample-key')
        self.save('edit', id=key, source=self.source, credential='')
        self.assertFalse(self.manager.catalog()['items'][0]['hasKey'])

    def test_read_only_and_conflicts(self):
        self.manager = Integrations([dict(self.source,id='fixed')],self.store)
        with self.assertRaises(ValueError):
            self.save('remove', id='fixed')
        revision = self.manager.revision
        self.save('add', source=self.source)
        self.assertFalse(self.manager.change(dict(revision=revision,op='add',source=self.source)))
        self.assertEqual(len(self.manager.sources),2)

    def test_migration_and_integrity(self):
        from src.vault import VaultError
        old = [dict(self.source, id='example', credential='fixture-for-migration')]
        self.store.write_text(json.dumps(old))
        updated = Integrations([], self.store)
        self.assertNotIn('fixture-for-migration', self.store.read_text())
        self.assertTrue(updated.catalog()['items'][0]['hasKey'])
        self.assertEqual(Integrations([], self.store).sources['example'], old[0])
        key = self.store.with_suffix('.key')
        key.write_bytes(os.urandom(32))
        with self.assertRaises(VaultError):
            Integrations([], self.store)
        key.unlink()
        with self.assertRaises(VaultError):
            Integrations([], self.store)
        self.assertFalse(key.exists())

    def test_draft_test_is_read_only(self):
        rev = self.manager.revision
        payload = dict(source=self.source, revision=rev)
        with patch('src.integrations.request',return_value=[{'Name':'private'}]):
            self.assertEqual(self.manager.test(payload), {'status':'reachable'})
        self.assertEqual(self.manager.catalog(), dict(items=[],revision=rev))
        self.assertFalse(self.store.exists())
        self.save('add',source=self.source,credential='sample-key')
        self.assertIsNone(self.manager.test(payload))
        payload.update(revision=self.manager.revision,id=next(iter(self.manager.sources)))
        with patch('src.integrations.request', side_effect=OSError):
            self.assertEqual(self.manager.test(payload), {'status':'offline'})
        payload['source'] = dict(self.source,url='https://other.example.org')
        with self.assertRaises(ValueError):
            self.manager.test(payload)

    def test_ignore_stale_poll(self):
        self.save('add', source=self.source)
        key, = self.manager.sources
        old = self.manager.sources[key]
        self.save('edit',id=key,source=dict(self.source,name='Cinema'))
        with patch('src.integrations.request',return_value=[]):
            self.manager._poll(key,old)
        self.assertNotIn(key,self.manager.results)
