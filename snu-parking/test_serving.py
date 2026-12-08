import re
import threading
import unittest
from urllib.request import Request, urlopen
from serve import ROOT, make_server

VERSION = '20261209-trip1'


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


if __name__ == '__main__':
    unittest.main()
