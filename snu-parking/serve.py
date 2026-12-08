"""Serve this app folder on the registered Kakao development origin."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class AppHandler(SimpleHTTPRequestHandler):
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
