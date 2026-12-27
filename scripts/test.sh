#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
# Local regression suite. No dependency downloads, app installation or device I/O.
set -eu
cd "$(dirname "$0")/.."
export PYTHONDONTWRITEBYTECODE=1
unset PYTHONOPTIMIZE
python3 scripts/tables.py --check
temp=$(mktemp -d)
trap 'rm -f "$temp/replay" "$temp/events"; rmdir "$temp"' EXIT
"${CC:-cc}" -std=c11 -O2 -Wall -Wextra -Werror -Ifirmware/core \
    examples/replay.c firmware/core/reference.c -o "$temp/replay"
"$temp/replay" < examples/motions.txt > "$temp/events"
diff -u "$temp/events" - <<'EXPECTED'
1040 previous
2120 next
3160 nod
4240 like-intent
EXPECTED
if printf '0 0 99999 0 0 0\n' | "$temp/replay" 2>/dev/null; then
    echo 'Invalid pose input accepted' >&2
    exit 1
fi
node tests/patcher.cjs
python3 tests/status.py
python3 tests/thresholds.py
python3 tests/preview_parity.py
if [ "$(uname -s)" = Darwin ]; then
    ./app/test.sh
else
    for file in app/tests/*.cjs; do node "$file"; done
fi
python3 tests/gait.py
python3 tests/moving_gestures.py
printf '%s\n' 'PASS offline suite.'
