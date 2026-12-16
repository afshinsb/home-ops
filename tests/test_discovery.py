import base64
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import collect
from src.discovery import inventory, reviewed
from src.profile_store import Profile
from src.studio import studio


class DiscoveryTests(unittest.TestCase):
    def test_sources(self):
        rows = [
            ['a', '0.0.0.0:8003->8096/tcp, [::]:8003->8096/tcp', '', '', '', '', ''],
            ['b', '127.0.0.1:3001->3000/tcp', '', '', '', '', ''],
            ['c', '', 'Music', 'https://music.example.org/', '', '', ''],
            ['d', '', '', 'https://hidden.example.org/', 'true', '', ''],
        ]
        with patch('collect.docker_rows', return_value=rows), patch('collect.service_names', return_value=['Sonarr', 'other']):
            apps = collect.find_apps('http://server.example.org', ['docker', 'system'])
        self.assertEqual([app['name'] for app in apps], ['a', 'Music', 'Sonarr'])
        self.assertEqual(apps[0]['href'], 'http://server.example.org:8003/')
        with TemporaryDirectory() as directory:
            path = Path(directory)/'discovery.json'
            collect.publish_list(path, apps)
            self.assertEqual(inventory(path)['apps'], apps)
            os.utime(path, (1, 1))
            self.assertEqual(inventory(path)['status'], 'stale')

    def test_review(self):
        for href in ['file:///app', 'https://user@example.org', 'https://example.org/?key=value']:
            with self.assertRaises(ValueError):
                reviewed([dict(name='Test', href=href)])

    def test_outage_does_not_replace_online_or_saved_photo(self):
        def offline(*args):
            raise OSError('offline')

        with TemporaryDirectory() as directory:
            profile = Profile(Path(directory), offline)
            profile.studio = studio
            self.assertEqual(profile.background('fixed', '1'), studio(None))
            self.assertFalse(profile.image.exists())
            profile.provider = lambda *_: ('81', b'photo')
            saved = profile.background('fixed', '1')
            self.assertEqual(saved, ('81', b'photo'))
            profile.provider = offline
            with self.assertRaises(OSError):
                profile.background('shuffle', '1')
            self.assertEqual(profile.background('fixed', '2'), saved)
            local = profile.background('shuffle', '2', source='studio')
            restored = Profile(Path(directory), offline)
            restored.studio = studio
            self.assertEqual(restored.background('fixed', '3'), local)
            self.assertEqual(restored.photo['source'], 'studio')

    def test_wallpaper_sources(self):
        with TemporaryDirectory() as directory:
            profile = Profile(Path(directory), None)
            profile.studio = studio
            first = profile.background('fixed', '1', source='studio')
            self.assertNotEqual(first, profile.background('shuffle', '1', source='studio'))
            image = bytes.fromhex('ffd8ffe00002ffd9')
            profile.library(dict(op='add', image=base64.b64encode(image).decode()))
            self.assertEqual(profile.background('shuffle', '1', source='personal')[1], image)
            self.assertEqual(Profile(Path(directory), None).background('fixed', '2')[1], image)
            self.assertEqual(profile.library(dict(op='clear'))['count'], 0)
