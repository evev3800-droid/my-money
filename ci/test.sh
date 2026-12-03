#!/usr/bin/env bash
# Проверка страницы перед отправкой: синтаксис JS + юнит-тесты.
# Использование: bash ci/test.sh [путь/к/index.html]   (по умолчанию app/assets/www/index.html)
set -e
cd "$(dirname "$0")/.."
HTML="${1:-app/assets/www/index.html}"
export MM_JS="$(mktemp --suffix=.js)"
python3 - "$HTML" "$MM_JS" <<'P'
import sys
s=open(sys.argv[1],encoding='utf-8').read()
a=s.find('<script>');b=s.rfind('</script>')
open(sys.argv[2],'w',encoding='utf-8').write(s[a+8:b])
P
node --check "$MM_JS"
grep -q '<meta name="mm-version"' "$HTML"
fail=0
for t in ci/tests/unit*.js; do
  r=$(node "$t" 2>&1 | tail -1); echo "$(basename "$t"): $r"
  [ "$r" = "ALL PASS" ] || fail=1
done
rm -f "$MM_JS"
exit $fail
