#!/usr/bin/env python3
"""Готовит страницу для телефонов (папка web/): сжатый и «запутанный» код + version.json.

  python3 ci/build_page.py app/assets/www/index.html web

- JS-код оборачивается в функцию и сжимается esbuild (имена переменных заменяются
  короткими) — исходник остаётся только в репозитории.
- version.json: версия, sha256, описание из CHLOG и подпись Ed25519 («sig»),
  если задан секрет MM_UPDATE_KEY (закрытый ключ PEM в base64). Оболочка 2.3+
  устанавливает обновление только с правильной подписью.
esbuild: переменная ESBUILD, локальная установка или `npx --yes esbuild@0.28.2`.
"""
import base64, hashlib, json, os, re, shutil, subprocess, sys, tempfile

src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding='utf-8').read()
m = re.search(r'<meta name="mm-version" content="([0-9.]+)"', text)
if not m:
    sys.exit('нет <meta name="mm-version"> в ' + src)
v = m.group(1)

a, b = text.find('<script>'), text.rfind('</script>')
if a < 0 or b < 0 or text.count('<script>') != 1:
    sys.exit('ожидается ровно один <script> в странице')
js = text[a + 8:b]

def esbuild_cmd():
    if os.environ.get('ESBUILD'):
        return [os.environ['ESBUILD']]
    for p in ('/opt/npm-tools/node_modules/.bin/esbuild', shutil.which('esbuild') or ''):
        if p and os.path.exists(p):
            return [p]
    return ['npx', '--yes', 'esbuild@0.28.2']

with tempfile.TemporaryDirectory() as d:
    inp, outp = os.path.join(d, 'a.js'), os.path.join(d, 'a.min.js')
    open(inp, 'w', encoding='utf-8').write('(function(){\n' + js + '\n})();\n')
    subprocess.run(esbuild_cmd() + [inp, '--minify', '--target=es2019', '--charset=utf8',
                                    '--legal-comments=none', '--log-level=warning', '--outfile=' + outp], check=True)
    mini = open(outp, encoding='utf-8').read().strip()

notice = '<!-- © Ruslan. Мои деньги. Все права защищены. Копирование и распространение без разрешения автора запрещено. -->\n'
built = notice + text[:a + 8] + mini + text[b:]
data = built.encode('utf-8')

os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'wb').write(data)
open(os.path.join(out, '.nojekyll'), 'w').close()

notes = {}
c = re.search(r"CHLOG=\(\)=>\[\['([0-9.]+)',L3\('((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\)", text)
if c and c.group(1) == v:
    notes = {'ru': c.group(2), 'az': c.group(3), 'en': c.group(4)}

info = {'v': v, 'file': 'index.html', 'sha256': hashlib.sha256(data).hexdigest(),
        'min_shell': '2.1.0', 'notes': notes}
key = os.environ.get('MM_UPDATE_KEY', '').strip()
if key:
    from cryptography.hazmat.primitives import serialization
    pk = serialization.load_pem_private_key(base64.b64decode(key), password=None)
    info['sig'] = base64.b64encode(pk.sign(data)).decode()
else:
    print('ВНИМАНИЕ: нет MM_UPDATE_KEY — обновление без подписи (оболочка 2.3+ его не примет)')
with open(os.path.join(out, 'version.json'), 'w', encoding='utf-8') as f:
    json.dump(info, f, ensure_ascii=False, indent=1)
print('version', v, info['sha256'][:12], 'signed' if 'sig' in info else 'unsigned',
      f'{len(text)//1024} KB -> {len(data)//1024} KB')
