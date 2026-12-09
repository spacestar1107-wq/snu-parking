import re
import threading
import unittest
from unittest.mock import patch
import json
import io
import serve
from urllib.request import Request, urlopen
from serve import ROOT, make_server

VERSION = '20261209-compact1'


class ServingTests(unittest.TestCase):
    def test_browser_graph_uses_one_version(self):
        html = (ROOT / 'index.html').read_text()
        entries = re.findall(r'<script type="module" src="([^"]+)"', html)
        self.assertEqual(len(entries), 3)
        self.assertIn(f'style.css?v={VERSION}', html)
        visited = set()
        def check(url):
            self.assertTrue(url.endswith('?v=' + VERSION), url)
            name = url.split('?')[0].removeprefix('./')
            if name in visited:
                return
            visited.add(name)
            source = (ROOT / name).read_text()
            for dependency in re.findall(r"from\s+['\"](\./[^'\"]+)['\"]", source):
                check(dependency)
        for entry in entries:
            check(entry)
        self.assertIn('parking-map-state.mjs', visited)
        for name in ('app.js', 'destination.js', 'parking-location.js'):
            self.assertIn("{cache:'no-store'}", (ROOT / name).read_text())

    def test_server_ignores_stale_cache_and_serves_its_own_folder(self):
        server = make_server(0)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f'http://127.0.0.1:{server.server_port}'
            for path in ('/', f'/app.js?v={VERSION}', '/data/parking-positions.json'):
                request = Request(base + path, headers={'If-Modified-Since': 'Wed, 01 Jan 2099 00:00:00 GMT'})
                with urlopen(request) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn('no-store', response.headers['Cache-Control'])
                    if path == '/':
                        self.assertEqual(response.read().decode(), (ROOT / 'index.html').read_text())
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_network_endpoint_success_and_failure_are_explicit(self):
        server = make_server(0)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/api/walking-network'
            with patch('serve.collect_network', return_value={"elements": []}):
                with urlopen(url) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(json.load(response), {"elements": []})
            from urllib.error import HTTPError
            with patch('serve.collect_network', side_effect=RuntimeError('연결 실패')):
                with self.assertRaises(HTTPError) as result:
                    urlopen(url)
                self.assertEqual(result.exception.code, 502)
                self.assertEqual(json.load(result.exception), {"error": "연결 실패"})
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_network_collection_has_source_metadata_and_reuses_public_data(self):
        sample = {"elements": [{"type": "way", "tags": {"highway": "footway"}}]}
        with patch('serve._network', None), patch('serve.urlopen', return_value=io.BytesIO(json.dumps(sample).encode())) as request:
            data = serve.collect_network()
            self.assertEqual(data['_snuWalking']['license'], 'ODbL-1.0')
            self.assertIn('fetchedAt', data['_snuWalking'])
            self.assertIs(serve.collect_network(), data)
            self.assertEqual(request.call_count, 1)
        with patch('serve._network', None), patch('serve.urlopen', side_effect=OSError('offline')):
            with self.assertRaises(RuntimeError):
                serve.collect_network()


if __name__ == '__main__':
    unittest.main()
