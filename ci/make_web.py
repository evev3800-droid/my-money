#!/usr/bin/env python3
"""Готовит папку для GitHub Pages (репозиторий my-money-web):
index.html + version.json (версия, sha256, описание) + .nojekyll.
Использование: python3 ci/make_web.py app/assets/www/index.html ../my_money_web
"""
import hashlib, json, os, re, shutil, sys

src, out = sys.argv[1], sys.argv[2]
html = open(src, 'rb').read()
text = html.decode('utf-8')
m = re.search(r'<meta name="mm-version" content="([0-9.]+)"', text)
if not m:
    sys.exit('нет <meta name="mm-version"> в ' + src)
v = m.group(1)
notes = {}
# описание из первой записи CHLOG: [['1.11',L3('ru','az','en')], ...
c = re.search(r"CHLOG=\(\)=>\[\[(?:NATIVE\?'[^']*':)?'([0-9.]+)',L3\('((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\)", text)
if c and c.group(1) == v:
    notes = {'ru': c.group(2), 'az': c.group(3), 'en': c.group(4)}
os.makedirs(out, exist_ok=True)
shutil.copyfile(src, os.path.join(out, 'index.html'))
open(os.path.join(out, '.nojekyll'), 'w').close()
info = {'v': v, 'file': 'index.html', 'sha256': hashlib.sha256(html).hexdigest(),
        'min_shell': '2.1.0', 'notes': notes}
with open(os.path.join(out, 'version.json'), 'w', encoding='utf-8') as f:
    json.dump(info, f, ensure_ascii=False, indent=1)
print('version', v, info['sha256'][:12])
