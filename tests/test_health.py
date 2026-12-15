import unittest
from unittest.mock import patch

from src.health import HealthChecks, check, endpoint


class HealthTest(unittest.TestCase):
    def test_no_credentials_or_query(self):
        for url in ('ftp://example.org', 'http://me@example.org', 'https://example.org/?x',
                    'https://example.org/#part', 'http://example.org:99999', 'http://example.org/\nnext'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                endpoint(url)

    def test_status_mapping_and_fallback(self):
        for code, expected in [(200, 'reachable'), (302, 'reachable'), (401, 'reachable'),
                               (403, 'reachable'), (404, 'degraded'), (500, 'degraded')]:
            with patch('src.health.HTTPSConnection') as connection:
                client = connection.return_value
                client.getresponse.return_value.status = code
                self.assertEqual(check(endpoint('https://example.org'))['status'], expected)
                client.request.assert_called_once()
        with patch('src.health.HTTPConnection') as connection:
            client = connection.return_value
            client.getresponse.return_value.status = 405
            check(endpoint('http://example.org'))
            self.assertEqual([c.args[0] for c in client.request.call_args_list], ['HEAD', 'GET'])
            client.request.side_effect = TimeoutError()
            self.assertEqual(check(endpoint('http://example.org'))['status'], 'offline')

    def test_approved_links_only_and_telemetry_wins(self):
        url = 'https://example.org/'
        monitor = HealthChecks(url)
        launcher = {'edits': {'one': {'custom': True, 'href': url},
                              'two': {'custom': True, 'href': url+'different'},
                              'three': {'custom': True, 'href': url},
                              'four': {'custom': True, 'href': url}}, 'hidden': ['four']}
        data = {'apps': {'three': {'status': 'down'}}}
        with patch('src.health.Thread') as thread, patch('src.health.monotonic', return_value=100):
            monitor.merge(data, {'groups': []}, launcher)
            thread.assert_called_once()
            self.assertEqual(data['apps'], {'one': {'status':'loading'}, 'three': {'status':'down'}})
            monitor.results[endpoint(url)] = (90, {'status':'reachable'})
            fresh = {}
            monitor.merge(fresh, {'groups': []}, launcher)
            self.assertEqual(fresh['apps']['one']['status'], 'reachable')
            thread.assert_called_once()
