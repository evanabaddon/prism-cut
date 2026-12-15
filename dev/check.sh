#!/usr/bin/env bash
# Prism Cut self-check: CLI smoke, plan validator, scaffold, strict TypeScript over every
# template, and (with --render) one still per engine/aspect via the real Remotion runtime.
#
# Usage:
#   bash dev/check.sh            # fast: CLI + validator + scaffold + tsc
#   bash dev/check.sh --render   # also render stills to dev/out/
#   REMOTION_GL=swangle bash dev/check.sh --render   # GPU-less Linux/CI (software WebGL for Three.js)
set -euo pipefail

DEV_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$DEV_DIR")"
PY="${PYTHON:-python3}"
RENDER=0
[[ "${1:-}" == "--render" ]] && RENDER=1

step() { printf '\n== %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }

step "1/6 CLI smoke: every scripts/*.py --help"
for script in "$ROOT"/scripts/*.py; do
  "$PY" -I "$script" --help >/dev/null 2>&1 || fail "$(basename "$script") --help exited non-zero"
done
echo "OK: $(ls "$ROOT"/scripts/*.py | wc -l | tr -d ' ') scripts"

step "2/6 Fixture audio: 9s silent narration"
mkdir -p "$DEV_DIR/public/audio"
"$PY" -I - "$DEV_DIR/public/audio/narration.wav" <<'PYEOF'
import sys, wave
with wave.open(sys.argv[1], "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(48000)
    wf.writeframes(b"\x00\x00" * 48000 * 9)
PYEOF
echo "OK: dev/public/audio/narration.wav"

step "3/6 Plan validator"
for plan in "$DEV_DIR"/fixtures/*.plan.json; do
  "$PY" -I "$ROOT/scripts/validate_plan.py" "$plan" --public-dir "$DEV_DIR/public" --strict
done
for plan in "$DEV_DIR"/fixtures/invalid/*.plan.json; do
  if "$PY" -I "$ROOT/scripts/validate_plan.py" "$plan" --public-dir "$DEV_DIR/public" >/dev/null 2>&1; then
    fail "validator accepted broken fixture $(basename "$plan")"
  fi
  echo "OK: rejected $(basename "$plan")"
done

step "4/6 Scaffold engines into dev/src (same path users get)"
"$PY" -I "$ROOT/scripts/scaffold_casefile.py" "$DEV_DIR/src" --force
"$PY" -I "$ROOT/scripts/scaffold_diorama.py" "$DEV_DIR/src" --force
"$PY" -I "$ROOT/scripts/scaffold_3d_pack.py" "$DEV_DIR/src" --force

step "5/6 Link shared runtime + strict tsc"
"$PY" -I "$ROOT/scripts/setup_runtime.py" --link "$DEV_DIR"
TSC="$DEV_DIR/node_modules/.bin/tsc"
[[ -x "$TSC" ]] || fail "tsc not found in shared runtime ($TSC)"
"$TSC" --noEmit -p "$DEV_DIR/tsconfig.json"
echo "OK: templates typecheck (strict)"

step "6/6 Render stills"
if [[ "$RENDER" -eq 0 ]]; then
  echo "SKIP: pass --render to render one still per composition into dev/out/"
else
  mkdir -p "$DEV_DIR/out"
  cd "$DEV_DIR"
  for comp in CasefileVertical:150 CasefileWide:150 CasefileCover:0 CasefileFrontpageVertical:0 CasefileFrontpageThumb:0 CasefilePosterVertical:0 CasefilePosterThumb:0 DioramaVertical:60 DioramaCover:0 Visual3D:60; do
    id="${comp%%:*}"
    frame="${comp##*:}"
    rm -f "out/$id.png"
    if ! npx remotion still src/index.ts "$id" "out/$id.png" --frame="$frame" --log=error \
      ${REMOTION_GL:+--gl="$REMOTION_GL"} >"out/$id.log" 2>&1 \
      || [[ ! -s "out/$id.png" ]]; then
      cat "out/$id.log" >&2
      fail "render $id"
    fi
    rm -f "out/$id.log"
    echo "OK: dev/out/$id.png"
  done
fi

printf '\nALL CHECKS PASSED\n'
