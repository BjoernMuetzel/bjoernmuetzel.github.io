"""Check local href/src/poster references and optionally JavaScript syntax.
Run from anywhere with Python 3; no third-party Python modules required.
External links are intentionally not requested over the network.
"""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
PAGES = sorted(ROOT.glob('*.html')) + sorted((ROOT / 'simulations').rglob('*.html'))


class References(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in {'href', 'src', 'poster'} and value:
                self.links.append((self.getpos()[0], value))


def main():
    missing = []
    checked = 0
    for page in PAGES:
        parser = References()
        parser.feed(page.read_text(encoding='utf-8', errors='replace'))
        for line, value in parser.links:
            url = urlsplit(value.strip())
            if url.scheme or url.netloc or not url.path:
                continue
            relative = unquote(url.path)
            target = ROOT / relative.lstrip('/') if relative.startswith('/') else page.parent / relative
            if target.is_dir():
                target /= 'index.html'
            checked += 1
            if not target.is_file():
                missing.append(f'{page.relative_to(ROOT)}:{line}: {value}')
    print(f'Checked {checked} local file references across {len(PAGES)} pages.')
    for failure in missing:
        print('Missing:', failure)
    scripts = sorted((ROOT / 'simulations').rglob('*.js')) + [ROOT / 'rose_windows/gallery.js']
    failures = 0
    if shutil.which('node'):
        for script in scripts:
            if subprocess.run(['node', '--check', str(script)]).returncode:
                failures += 1
        print(f'Checked syntax of {len(scripts)} new-component JavaScript files.')
    else:
        print('Node.js not installed; JavaScript syntax check skipped.')
    return int(bool(missing or failures))


if __name__ == '__main__':
    sys.exit(main())
