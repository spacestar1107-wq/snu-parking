"""Package original, unmodified font distributions for static hosting."""
from pathlib import Path
from urllib.request import Request, urlopen
import io
import sys
import zipfile

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)


def download(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.bing.co.kr/news/media_font"})
    with urlopen(request, timeout=30) as response:
        data = response.read(15 * 1024 * 1024 + 1)
    if len(data) > 15 * 1024 * 1024:
        raise ValueError("Font distribution is too large")
    return data


def font(name, data):
    if len(data) < 1000 or data[:4] not in (b'\x00\x01\x00\x00', b'OTTO', b'true'):
        raise ValueError("Invalid font: " + name)
    (OUT / name).write_bytes(data)
    print(f"Web font bundled: {name} ({len(data)} bytes)", flush=True)


font('Jua-Regular.ttf', download('https://raw.githubusercontent.com/google/fonts/main/ofl/jua/Jua-Regular.ttf'))
(OUT / 'Jua-OFL.txt').write_bytes(download('https://raw.githubusercontent.com/google/fonts/main/ofl/jua/OFL.txt'))
archive = zipfile.ZipFile(io.BytesIO(download('https://www.bing.co.kr/font/Binggrae_TTF.zip')))
files = [item for item in archive.infolist() if item.filename.lower().endswith('.ttf') and not item.filename.startswith('__MACOSX/')]
regular = next((item for item in files if 'bold' not in item.filename.lower()), None)
bold = next((item for item in files if 'bold' in item.filename.lower()), None)
if regular is None or bold is None:
    raise ValueError('Binggrae regular/bold files missing: ' + str([item.filename for item in files]))
for name, item in [('Binggrae-Regular.ttf', regular), ('Binggrae-Bold.ttf', bold)]:
    if item.file_size > 10 * 1024 * 1024:
        raise ValueError('Font file too large')
    font(name, archive.read(item))
for index, item in enumerate(archive.infolist()):
    if item.filename.lower().endswith(('.txt', '.pdf')) and item.file_size < 1024 * 1024:
        (OUT / ('Binggrae-notice-' + str(index) + Path(item.filename).suffix)).write_bytes(archive.read(item))
(OUT / 'SOURCES.txt').write_text('Jua: https://www.woowahan.com/fonts and https://github.com/google/fonts/tree/main/ofl/jua\nJua license: Jua-OFL.txt\nBinggrae: https://www.bing.co.kr/news/media_font\nOriginal distribution: https://www.bing.co.kr/font/Binggrae_TTF.zip\nBinggrae copyright and terms: https://www.bingfont.co.kr/license.html\nFont files are included without changing their contents.\n', encoding='utf-8')
