"""Fails when a page points to a local file or anchor that does not exist."""
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
pages = {p.name: p.read_text(encoding='utf-8') for p in root.glob('*.html')}
ids = {name: set(re.findall(r'\bid="([^"]+)"', text)) for name, text in pages.items()}
bad = []
for name, text in pages.items():
    for ref in re.findall(r'\b(?:href|src|poster)="([^"]+)"', text):
        if ref.startswith(('http:', 'https:', 'data:', 'mailto:', 'tel:')) or ref == '#':
            continue
        path, _, anchor = ref.partition('#')
        if path and not (root / path.split('?')[0]).is_file():
            bad.append(f'{name}: missing file {ref}')
        elif anchor and path != 'soon.html' and anchor not in ids.get(path or name, set()):
            bad.append(f'{name}: missing anchor {ref}')

if 'index.html' not in pages:
    bad.append('index.html is missing')
print(f'{len(pages)} pages checked, {len(bad)} problems')
print('\n'.join(sorted(set(bad))))
sys.exit(1 if bad else 0)
