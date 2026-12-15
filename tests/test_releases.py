import unittest
from unittest.mock import patch

import server


class ReleaseTest(unittest.TestCase):
    def test_stable_tag_and_cache(self):
        for tag, newer in [('v1.10.0', True), ('v1.2.0', False), ('v' + server.VERSION, False)]:
            with self.subTest(tag=tag), patch.object(server, '_release_cache', (0, None)), \
                    patch.object(server, 'read_json', return_value={'tag_name': tag}) as get:
                for _ in range(2):
                    result = server.release_status()
                    self.assertIn('checkedAt', result)
                    self.assertEqual((result['latest'], result['newer']), (tag, newer))
                get.assert_called_once()

    def test_manual_refresh_bypasses_automatic_cache_and_coalesces_clicks(self):
        replies = [{'tag_name':'v1.2.1'}, {'tag_name':'v1.4.0'}]
        with patch.object(server, '_release_cache', (0, None)), \
                patch.object(server, 'read_json', side_effect=replies) as get:
            self.assertFalse(server.release_status()['newer'])
            self.assertTrue(server.release_status(force=True)['newer'])
            self.assertEqual(server.release_status(force=True), server.release_status())
            self.assertEqual(get.call_count, 2)

    def test_unavailable(self):
        for reply in (None, {}, {'tag_name': 'v2.0.0-beta'}, OSError('offline')):
            with self.subTest(reply=reply), patch.object(server, '_release_cache', (0, None)), \
                    patch.object(server, 'read_json', side_effect=[reply]):
                self.assertTrue(server.release_status()['unavailable'])
