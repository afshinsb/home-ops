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
