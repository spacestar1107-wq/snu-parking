"""Serve this app folder on the registered Kakao development origin."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode, urlsplit
from datetime import datetime, timezone
import json
import threading

ROOT = Path(__file__).resolve().parent


QUERY = '[out:json][timeout:25];way["highway"](37.443,126.939,37.477,126.978);(._;>;);out body;'
ENDPOINTS = ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")
MAX_BYTES = 20 * 1024 * 1024
_network = None
_network_lock = threading.Lock()


def collect_network():
    global _network
    with _network_lock:
        if _network is not None:
            return _network
        for endpoint in ENDPOINTS:
            try:
                url = endpoint + "?" + urlencode({"data": QUERY})
                request = Request(url, headers={"User-Agent": "SNU-Parking-Research/1.0", "Accept": "application/json"})
                with urlopen(request, timeout=32) as response:
                    raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError("자료가 너무 큽니다")
                data = json.loads(raw)
                if not isinstance(data, dict) or data.get("remark") or not any(e.get("type") == "way" and "highway" in e.get("tags", {}) for e in data.get("elements", [])):
                    raise ValueError("완전한 도로 자료가 아닙니다")
                data["_snuWalking"] = {"fetchedAt": datetime.now(timezone.utc).isoformat(), "source": endpoint, "bbox": [37.443, 126.939, 37.477, 126.978], "license": "ODbL-1.0", "attribution": "© OpenStreetMap contributors"}
                _network = data
                return data
            except (OSError, ValueError):
                continue
        raise RuntimeError("공개 보행로 서버에 연결하지 못했어요. 잠시 후 다시 시도하거나 OSM JSON 파일을 불러와 주세요.")


class AppHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/api/walking-network":
            return super().do_GET()
        try:
            content = collect_network()
            status = 200
        except RuntimeError as error:
            content = {"error": str(error)}
            status = 502
        raw = json.dumps(content, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def send_head(self):
        # A freshly downloaded ZIP can have timestamps older than cached files.
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


def make_server(port=8000):
    return ThreadingHTTPServer(("127.0.0.1", port), partial(AppHandler, directory=str(ROOT)))


def main():
    try:
        server = make_server()
    except OSError as error:
        raise SystemExit(f"서버를 시작하지 못했어요: {error}\n기존 서버를 Ctrl+C로 종료한 뒤 다시 실행해 주세요.")
    print(f"실행 폴더: {ROOT}\nhttp://localhost:8000  (종료: Ctrl+C)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
