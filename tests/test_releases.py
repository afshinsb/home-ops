import unittest
from unittest.mock import patch

import server


class ReleaseTest(unittest.TestCase):
    def test_stable_tag_and_cache(self):
        for tag, newer in [('v1.10.0', True), ('v1.2.0', False), ('v' + server.VERSION, False)]:
            with self.subTest(tag=tag), patch.object(server, '_release_cache', (0, None)), \
                    patch.object(server, 'read_json', return_value={'tag_name': tag}) as get:
                for _ in range(2):
                    self.assertEqual(server.release_status(), {'latest': tag, 'newer': newer})
                get.assert_called_once()

    def test_unavailable(self):
        for reply in (None, {}, {'tag_name': 'v2.0.0-beta'}, OSError('offline')):
            with self.subTest(reply=reply), patch.object(server, '_release_cache', (0, None)), \
                    patch.object(server, 'read_json', side_effect=[reply]):
                self.assertEqual(server.release_status(), {'unavailable': True})
