#!/usr/bin/env bash
# Prism Cut self-check: CLI smoke, plan validator, scaffold, strict TypeScript over every
# template, and optionally stills per engine/aspect and a prism.py end-to-end run.
#
# Usage:
#   bash dev/check.sh                  # fast: CLI + validator + scaffold + tsc
#   bash dev/check.sh --render         # also render stills to dev/out/
#   bash dev/check.sh --e2e            # also run prism.py end-to-end (synthetic VO -> mp4) for both engines
#   REMOTION_GL=swangle bash dev/check.sh --render --e2e   # GPU-less Linux/CI (software WebGL for Three.js)
set -euo pipefail

DEV_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$DEV_DIR")"
PY="${PYTHON:-python3}"

step() { printf '\n== %s\n' "$1"; }
fail() { printf 'FAIL: %s\n' "$1" >&2; exit 1; }

RENDER=0
E2E=0
for arg in "$@"; do
  case "$arg" in
    --render) RENDER=1 ;;
    --e2e) E2E=1 ;;
    *) fail "unknown option: $arg (use --render, --e2e)" ;;
  esac
done

step "1/7 CLI smoke: every scripts/*.py --help"
for script in "$ROOT"/scripts/*.py; do
  "$PY" -I "$script" --help >/dev/null 2>&1 || fail "$(basename "$script") --help exited non-zero"
done
echo "OK: $(ls "$ROOT"/scripts/*.py | wc -l | tr -d ' ') scripts"
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "score_highlights.py: rolling auto-subs drift past their cues"
import sys
sys.path.insert(0, sys.argv[1])
import score_highlights as sh
# YouTube auto-subs: 2-line cues that overlap the next one, and short closers that end with the previous cue.
cues = []
for i in range(900):
    start = i * 2000
    cues.append((start, start + 4000, f"kata{i}a kata{i}b kata{i}c kata{i}d"))
    cues.append((start + 1500, start + 4000, f"tutup{i}"))
words = sh.build_words(cues)
last_end = max(c[1] for c in cues)
drift = words[-1]["end"] - last_end
if drift > 0 or any(w["end"] > last_end for w in words):
    print(f"words end {drift / 1000:.0f}s after the last cue", file=sys.stderr)
    sys.exit(1)
late = max(w["start"] - int(w["text"][4:-1]) * 2000 for w in words if w["text"].startswith("kata") and w["text"].endswith("a"))
if late > 1:
    print(f"a cue's first word lands {late:.0f} ms after the cue starts (rolling cues end when they scroll away)", file=sys.stderr)
    sys.exit(1)
print(f"OK: score_highlights.py keeps rolling auto-sub timing ({len(cues)} cues, no drift)")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "prism.py: whisper name prompt"
import json, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import prism
p = prism.Project(Path(sys.argv[2]), "names")
p.raw.mkdir(parents=True, exist_ok=True)
p.state = {"language": "id", "url": "https://example.com/v", "section": "00:00:10.000-00:00:40.000", "keywords": "Prism Cut"}
(p.raw / "episode.meta.json").write_text(json.dumps({"title": "NGOBROL BARENG REZA ARAP", "uploader": "Kanal Contoh"}))
lines = [
    "Bukan gitu. aku telepon Cynthia gitu", "terus Reza Arap bilang", "Bukan, bukan gitu juga", "bikin album Weird Genius kemarin",
    "kata Cynthia sih begitu.", "Harus pelan. harus banget", "jadi bukan main", "aku sama Reza tadi",
]
srt = "".join(f"{i + 1}\n00:00:{12 + 3 * i:02d},000 --> 00:00:{15 + 3 * i:02d},000\n{line}\n\n" for i, line in enumerate(lines))
(p.raw / "episode.id.srt").write_text(srt)
prompt = prism.whisper_prompt(p)
want = {"Prism Cut", "Cynthia", "Reza Arap", "Weird Genius", "Reza", "Arap"}
noise = {"Bukan", "Harus", "Ngobrol", "Bareng"}
got = {s.strip() for s in (prompt or "").split(",")}
if not want <= got or got & noise:
    print(f"prompt {prompt!r}: missing {want - got}, noise {got & noise}", file=sys.stderr)
    sys.exit(1)
print(f"OK: whisper prompt keeps names, drops sentence starters ({prompt})")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "smart_crop.py: shot-aware reframe"
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import smart_crop as sc
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
env = {"lt": lambda a, b: float(a < b), "gte": lambda a, b: float(a >= b), "between": lambda t, a, b: float(a <= t <= b)}
value = lambda expr, t: eval(expr, {"__builtins__": {}}, {**env, "t": t})
line = sc._linear_expr([(0.0, 100.0), (2.0, 100.0), (2.995, 100.0), (3.0, 700.0), (5.0, 300.0)])
want = {0.0: 100, 1.0: 100, 2.5: 100, 3.0: 700, 4.0: 500, 5.0: 300, 9.0: 300}
bad = {t: value(line, t) for t, v in want.items() if abs(value(line, t) - v) > 0.5}
step = sc._step_expr([(1.0, 2.0, 50.0), (4.0, 6.0, 80.0)], 10.0)
bad.update({f"step@{t}": value(step, t) for t, v in {0.5: 10, 1.5: 50, 3.0: 10, 5.0: 80, 7.0: 10}.items() if abs(value(step, t) - v) > 0.01})
if bad:
    print(f"crop expressions off: {bad}", file=sys.stderr)
    sys.exit(1)
src = out / "wide.mp4"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=25:d=4",
                "-f", "lavfi", "-i", "sine=f=440:d=4", "-shortest", "-pix_fmt", "yuv420p", str(src)], check=True)
pair = [{"cx": 0.25, "cy": 0.3, "faceH": 0.12}, {"cx": 0.78, "cy": 0.3, "faceH": 0.12}]
track = {
    "shots": [
        {"startSec": 0.0, "endSec": 1.8, "layout": "track"},
        {"startSec": 2.0, "endSec": 3.8, "layout": "split", "splitPair": pair},
    ],
    "keyframes": [{"timeSec": 0.0, "cropX": 0}, {"timeSec": 1.8, "cropX": 400}, {"timeSec": 4.0, "cropX": 400}],
}
vertical = out / "vertical.mp4"
sc.render_shot_aware(src, vertical, track, 540, 960, 30)
probe = sc.probe_video(vertical)
if (probe["width"], probe["height"]) != (540, 960) or abs(probe["durationSec"] - 4.0) > 0.15 or not probe["hasAudio"]:
    print(f"shot-aware render: {probe}", file=sys.stderr)
    sys.exit(1)
rows = []
for t in (0.5, 3.0):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(t), "-i", str(vertical), "-frames:v", "1",
                          "-vf", "crop=540:6:0:477,format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    rows.append(sum(raw) / len(raw))
if not rows[1] < 20 < rows[0]:
    print(f"the split shot should show the dark divider mid-frame (row brightness {rows})", file=sys.stderr)
    sys.exit(1)
print("OK: smart_crop.py tracks keyframes per frame and splits wide two-shots")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "smart_crop.py: OpenCV face analysis"
import json, os, subprocess, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
try:
    import cv2
    import numpy as np
except ImportError:
    if os.environ.get("PRISM_REQUIRE_OPENCV"):
        print("PRISM_REQUIRE_OPENCV is set but cv2/numpy are missing", file=sys.stderr)
        sys.exit(1)
    print('SKIP: OpenCV analysis checks need opencv-python-headless<5 (set PYTHON to a Python that has it)')
    sys.exit(0)
import smart_crop as sc
if not hasattr(cv2, "CascadeClassifier"):
    print(f"OpenCV {cv2.__version__} has no CascadeClassifier: pin opencv-python-headless<5", file=sys.stderr)
    sys.exit(1)
W, H, FPS = 640, 360, 5

def person(cx, cy=0.3, size=60):
    return (int(cx * W - size / 2), int(cy * H - size / 2), size, size)

def moving(boxes_energy):
    m = np.zeros((H, W), dtype=np.uint8)
    for (x, y, w, h), e in boxes_energy:
        m[y:min(H, y + int(h * 2.4)), max(0, x - w // 2):min(W, x + int(w * 1.5))] = e
    return m

host, guest, lamp, solo = person(0.27), person(0.68), person(0.86, 0.22, 44), person(0.40)
anchor, screen = person(0.45), person(0.84, 0.6, 50)
samples = []
for i in range(30):
    faces = [host] + ([guest] if i % 10 else []) + ([lamp] if i % 2 else [])
    samples.append({"timeSec": i / FPS, "shotId": 0, "faces": faces,
                    "motion": moving([(host, 18), (guest, 4), (lamp, 12)]) if i else np.zeros((H, W), np.uint8)})
for i in range(30, 50):
    samples.append({"timeSec": i / FPS, "shotId": 1, "faces": [solo],
                    "motion": moving([(solo, 16)]) if i > 30 else np.zeros((H, W), np.uint8)})
for i in range(50, 70):
    samples.append({"timeSec": i / FPS, "shotId": 2, "faces": [anchor] + ([screen] if i % 7 == 0 else []),
                    "motion": moving([(anchor, 8), (screen, 25)]) if i > 50 else np.zeros((H, W), np.uint8)})
plan = sc.plan_shots(samples, src_w=1920, src_h=1080, src_fps=25.0, ana_w=W, ana_h=H, total_duration=14.0, sample_fps=FPS)
wide, close, ad = plan["shots"]
anchor_x = {k["cropX"] for k in plan["keyframes"] if k["shotId"] == 2}
pair = [round(p["cx"], 2) for p in wide.get("splitPair", [])]
solo_x = {k["cropX"] for k in plan["keyframes"] if k["shotId"] == 1}
want_x = round(0.40 * 1920 - 608 / 2)
problems = []
if wide["layout"] != "split" or pair != [0.27, 0.68]:
    problems.append(f"wide shot: {wide['layout']} {pair} (the steady listener, not the flickering lamp)")
if close["layout"] != "track" or not solo_x or any(abs(x - want_x) > 12 for x in solo_x):
    problems.append(f"close-up: {close['layout']} cropX {sorted(solo_x)} (want ~{want_x})")
if not anchor_x or any(abs(x - round(0.45 * 1920 - 608 / 2)) > 12 for x in anchor_x):
    problems.append(f"speaker beside an animated screen: cropX {sorted(anchor_x)} (the screen, seen 3 times, took the crop)")
if plan["recommendedMode"] != "shot-aware":
    problems.append(f"mode {plan['recommendedMode']}")
src, track = Path(sys.argv[2]) / "wide.mp4", Path(sys.argv[2]) / "cv-track.json"
proc = subprocess.run([sys.executable, "-I", f"{sys.argv[1]}/smart_crop.py", str(src), "--mode", "auto", "--width", "540",
                       "--height", "960", "--out-track", str(track), "--out-video", str(Path(sys.argv[2]) / "cv-vertical.mp4")],
                      capture_output=True, text=True)
data = json.loads(track.read_text()) if track.is_file() else {}
if proc.returncode or not data.get("opencvAvailable") or not data.get("keyframes") or "shots" not in data:
    problems.append(f"smart_crop.py with OpenCV {cv2.__version__}: rc {proc.returncode}, {proc.stderr[-300:]}")
if problems:
    print("; ".join(problems), file=sys.stderr)
    sys.exit(1)
print(f"OK: OpenCV {cv2.__version__} face analysis: wide shot splits host+guest past a lamp, close-up tracks the speaker, a flashing screen never takes the crop")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "verify_render.py: face gate"
import json, os, subprocess, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import verify_render as vr
times = [i * 0.5 for i in range(20)]
found = [True] * 4 + [False] * 7 + [True] * 3 + [False] * 4 + [True, False]
spans = vr.faceless_spans(times, found, 0.5, 3.0)
if spans != [{"startSec": 2.0, "endSec": 5.5}]:
    print(f"faceless spans {spans}", file=sys.stderr)
    sys.exit(1)
try:
    import cv2  # noqa: F401
except ImportError:
    if os.environ.get("PRISM_REQUIRE_OPENCV"):
        print("PRISM_REQUIRE_OPENCV is set but cv2 is missing", file=sys.stderr)
        sys.exit(1)
    print("OK: verify_render.py finds faceless spans (CLI face check SKIP: no OpenCV)")
    sys.exit(0)
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
clip, report = out / "faceless.mp4", out / "faceless-qa.json"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=360x640:r=30:d=5",
                "-pix_fmt", "yuv420p", str(clip)], check=True)
subprocess.run([sys.executable, "-I", f"{sys.argv[1]}/verify_render.py", str(clip), "--expect-faces", "--out-json", str(report)],
               capture_output=True, check=False)
data = json.loads(report.read_text())
face = data.get("faceQa") or {}
if not face.get("checked") or face.get("facelessSpans") != [{"startSec": 0.0, "endSec": 5.0}] or not any("No face" in w for w in data["warnings"]):
    print(f"faceless render: {face} {data.get('warnings')}", file=sys.stderr)
    sys.exit(1)
print("OK: verify_render.py --expect-faces warns when a render shows no face for 3s+")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "sync_timeline.py: cold-open teaser"
import json, subprocess, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import prism
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
said = "ini awal yang pelan banget sih . nah terus gue stop minum total ! habis itu hidup beda".split()
words = [{"text": " " + w, "startMs": 500 + i * 400, "endMs": 500 + i * 400 + 300} for i, w in enumerate(said) if w not in ".!"]
for w, nxt in zip(said, said[1:]):
    if nxt in ".!":
        hit = next(x for x in words if x["text"] == " " + w)
        hit["text"] += nxt
(out / "cap.json").write_text(json.dumps(words))
(out / "cuts.json").write_text(json.dumps({"segments": [
    {"startSec": 0.0, "endSec": 3.0, "trimBeforeFrames": 0, "durationInFrames": 90},
    {"startSec": 3.4, "endSec": 7.4, "trimBeforeFrames": 102, "durationInFrames": 120},
]}))
teaser = next(x for x in words if x["text"] == " stop")["startMs"], next(x for x in words if x["text"] == " total!")["endMs"]
plain, cold = out / "plain.json", out / "teaser.json"
for target, extra in ((plain, []), (cold, ["--teaser", f"{teaser[0]}-{teaser[1]}"])):
    subprocess.run([sys.executable, "-I", f"{sys.argv[1]}/sync_timeline.py", str(out / "cap.json"), "--cuts", str(out / "cuts.json"),
                    "--fps", "30", "--out", str(target), *extra], check=True, capture_output=True)
a, b = json.loads(plain.read_text()), json.loads(cold.read_text())
lead = b["segments"][0]
main_a = [(c["text"], c["startFrame"]) for c in a["captions"]]
main_b = [(c["text"], c["startFrame"] - lead["durationInFrames"]) for c in b["captions"] if not c.get("teaser")]
spoken = [c["text"].strip() for c in b["captions"] if c.get("teaser")]
problems = []
if not lead.get("teaser") or lead["editedStartFrame"] != 0 or b["segments"][1]["editedStartFrame"] != lead["durationInFrames"]:
    problems.append(f"teaser segment {lead}")
if main_a != main_b:
    problems.append("the clip's own captions moved by more than the teaser length")
if spoken != ["stop", "minum", "total!"] or any(c["endFrame"] > lead["durationInFrames"] for c in b["captions"] if c.get("teaser")):
    problems.append(f"teaser captions {spoken}")
if b["totalDurationInFrames"] != a["totalDurationInFrames"] + lead["durationInFrames"]:
    problems.append("total length")
lines = prism.teaser_lines(a)
if not lines or "stop" not in lines[0]["text"]:
    problems.append(f"teaser_lines picked {lines}")
quote = prism.cover_quote(a)
if quote != "nah terus gue stop minum total!":
    problems.append(f"cover quote {quote!r}")
if problems:
    print("; ".join(problems), file=sys.stderr)
    sys.exit(1)
print(f"OK: teaser plays '{' '.join(spoken)}' first ({lead['durationInFrames']}f), the clip follows unchanged")
PYCHECK
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "prism.py: caption name respelling"
import sys
sys.path.insert(0, sys.argv[1])
import prism
heard = " Aku telfon Zintia, terus harap Arap bikin albumnya we're genius, itu reza harap. Sin sinar"
captions = [{"text": " " + w, "startMs": i * 300, "endMs": i * 300 + 250} for i, w in enumerate(heard.split())]
fixes = prism.fix_name_spellings(captions, ["Weird Genius", "Cynthia", "Reza Arap", "Arap", "Reza", "Sin"])
got = "".join(c["text"] for c in captions)
want = " Aku telfon Cynthia, terus harap Arap bikin albumnya Weird Genius, itu Reza harap. Sin sinar"
if got != want or [c["startMs"] for c in captions] != [i * 300 for i in range(len(captions))]:
    print(f"got {got!r} ({fixes})", file=sys.stderr)
    sys.exit(1)
print(f"OK: caption names respelled by sound, common words kept ({len(fixes)} fixes)")
PYCHECK
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "prism.py: captions respelled from the episode subtitles"
import sys
sys.path.insert(0, sys.argv[1])
import prism
heard = [
    ("Nyari", 0.4), (" setrub,", 0.49), (" gak", 0.5), (" tau", 0.6), (" asa", 0.5), (" murah", 0.5), (" gue", 0.9),
    (" studio", 0.7), (" terus", 0.9), (" privasi", 0.5), (" mu.", 0.5), (" Terus", 0.9), (" mau", 0.95), (" lagi", 0.9),
    (" korestral", 0.3),
]
said = ["Nyari", "stroke.", "enggak", "tahu", "asam", "urat", "gua", "studionya", "terus", "privasimu.", "Terus", "kamu",
        "lagi", "kolesterol"]
captions = [{"text": t, "startMs": i * 400, "endMs": i * 400 + 350, "timestampMs": i * 400 + 175, "confidence": c}
            for i, (t, c) in enumerate(heard)]
subs = [{"text": t, "start": i * 400 + 150} for i, t in enumerate(said[:13])] + [{"text": said[13], "start": 9000}]
fixes = prism.fix_from_subtitles(captions, subs)
text = [w["text"] for w in captions]
want = ["Nyari", " stroke,", " gak", " tau", " asam", " urat", " gue", " studio", " terus", " privasimu.", " Terus",
        " mau", " lagi", " korestral"]
merged = captions[9]
if text != want or (merged["startMs"], merged["endMs"]) != (3600, 4350) or captions[1]["startMs"] != 400:
    print(f"got {text} {merged} {fixes}", file=sys.stderr)
    sys.exit(1)
heard = [" sebotol", " Wokok", " dan", " area", " terbentuk", " lah", " image", " gue", " udah", " bilang", " berkat", " kari"]
said = ["sebotol", "rokok", "dan", "akhirnya", "terbentuklah", "image", "gue", "udah", "gua", "bilangin", "berkali-kali"]
captions = [{"text": t, "startMs": i * 400, "endMs": i * 400 + 350, "timestampMs": i * 400 + 175, "confidence": 0.4}
            for i, t in enumerate(heard)]
fixes += prism.fix_from_subtitles(captions, [{"text": t, "start": i * 400} for i, t in enumerate(said)])
text = [w["text"] for w in captions]
want = [" sebotol", " rokok", " dan", " akhirnya", " terbentuklah", " image", " gue", " udah", " gue", " bilangin", " berkali-kali"]
if text != want or [(w["startMs"], w["endMs"]) for w in captions[3:5]] != [(1200, 1550), (1600, 2350)]:
    print(f"got {text} {captions[3:5]}", file=sys.stderr)
    sys.exit(1)
heard = [" gak", " tau", " kok", " di", " si", " fisiknya"]
captions = [{"text": t, "startMs": i * 300, "endMs": i * 300 + 250, "timestampMs": i * 300 + 125, "confidence": 0.3}
            for i, t in enumerate(heard)]
fixes += prism.fix_from_subtitles(captions, [{"text": t, "start": i * 300} for i, t in enumerate(["enggak", "tahu", "kondisi", "fisiknya"])])
if [w["text"] for w in captions] != [" gak", " tau", " kondisi", " fisiknya"] or (captions[2]["startMs"], captions[2]["endMs"]) != (600, 1450):
    print(f"got {captions}", file=sys.stderr)
    sys.exit(1)
print(f"OK: captions respelled from the subtitles, slang and sure words kept ({len(fixes)} fixes)")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "transcribe.py / prism.py: whisper.cpp words and model pick"
import os, shutil, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import prism, transcribe
data = {"transcription": [
    {"offsets": {"from": 0, "to": 40}, "text": "", "tokens": [{"text": "[_BEG_]", "p": 0.9}]},
    {"offsets": {"from": 40, "to": 300}, "text": " Karena", "tokens": [{"text": " Karena", "p": 0.35}]},
    {"offsets": {"from": 2380, "to": 2740}, "text": " flow.", "tokens": [{"text": " flow", "p": 0.9}, {"text": ".", "p": 0.5}, {"text": "[_TT_137]", "p": 0.4}]},
]}
words = transcribe.parse_whisper_cpp(data)
if [(w["word"], w["start_ms"], round(w["p"], 2)) for w in words] != [("Karena", 40, 0.35), ("flow.", 2380, 0.7)]:
    print(f"got {words}", file=sys.stderr)
    sys.exit(1)
root = Path(sys.argv[2]) / "models-root"
shutil.rmtree(root, ignore_errors=True)
(root / "_models").mkdir(parents=True)
(root / "_models" / "ggml-medium.bin").write_bytes(b"0" * 300)
(root / "_models" / "ggml-large-v3-turbo-q5_0.bin").write_bytes(b"0" * 200)
os.environ.pop("WHISPER_CPP_MODEL", None)
prism.shutil.which = lambda name: "/usr/bin/" + name
pick = prism.whisper_cpp_model(root)
prism.shutil.which = lambda name: None
if pick is None or pick.name != "ggml-large-v3-turbo-q5_0.bin" or prism.whisper_cpp_model(root) is not None:
    print(f"got {pick}", file=sys.stderr)
    sys.exit(1)
if not transcribe.is_turbo("ggml-large-v3-turbo-q5_0.bin") or transcribe.is_turbo("small"):
    sys.exit(1)
print("OK: whisper.cpp word confidence parsed; prism.py picks the turbo model only when whisper-cli exists")
PYCHECK
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "prism.py: words Whisper skipped put back from the subtitles"
import sys
sys.path.insert(0, sys.argv[1])
import prism

def words(spec):
    return [{"text": t, "startMs": a, "endMs": b, "timestampMs": (a + b) // 2, "confidence": 0.8} for t, a, b in spec]

def subs(spec):
    return [{"text": t, "start": at} for t, at in spec]

said = subs([("banget.", -400), ("Karena?", 0), ("Nyari", 480), ("stroke.", 823), ("Ya", 1166), ("karena", 1509),
             ("dia", 1851), ("free", 2100)])
captions = words([("Karena", 40, 300), (" dia", 300, 1800), (" free", 1800, 2380)])
filled = prism.fill_skipped_words(captions, said)
text = [w["text"] for w in captions]
want = ["Karena?", " Nyari", " stroke.", " Ya", " karena", " dia", " free"]
starts = [w["startMs"] for w in captions]
if text != want or starts[0] != 40 or captions[5]["endMs"] != 1800 or starts != sorted(starts) or captions[1]["confidence"] != 0.0:
    print(f"got {filled} {captions}", file=sys.stderr)
    sys.exit(1)
captions = words([("Aku", 0, 200), (" akan", 200, 1500), (" minta", 1500, 1800)])
prism.fill_skipped_words(captions, subs([("Aku", 0), ("gak", 300), ("akan", 600), ("akan", 900), ("minta", 1500)]))
steady = words([("Aku", 0, 300), (" akan", 300, 650), (" minta", 650, 1100)])
prism.fill_skipped_words(steady, subs([("Aku", 0), ("gak", 300), ("akan", 600), ("minta", 900)]))
if [w["text"] for w in captions] != ["Aku", " gak", " akan", " minta"] or len(steady) != 3:
    print(f"got {captions} {steady}", file=sys.stderr)
    sys.exit(1)
print(f"OK: skipped words put back from the subtitles ({filled[0]!r}), no doubles, none without room")
PYCHECK
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "prism.py: plan captionFixes"
import sys
sys.path.insert(0, sys.argv[1])
import prism
said = ["Bukan", " buat", " arwah,", " cuma", " badar", " gue.", " Omet", " sekarang"]
captions = [{"text": t, "startMs": i * 400, "endMs": i * 400 + 350, "timestampMs": i * 400 + 175, "emphasis": i == 4}
            for i, t in enumerate(said)]
missing = prism.apply_caption_fixes(captions, {"arwah": "taroan", "badar gue": "badan gue", "omet": "OMAD", "zzz": "x"})
text = [c["text"] for c in captions]
want = ["Bukan", " buat", " taroan,", " cuma", " badan", " gue.", " OMAD", " sekarang"]
if text != want or missing != ["zzz"] or not captions[4]["emphasis"] or (captions[2]["startMs"], captions[2]["endMs"]) != (800, 1150):
    print(f"got {text} missing {missing}", file=sys.stderr)
    sys.exit(1)
captions = [{"text": " kok", "startMs": 0, "endMs": 200}, {"text": " di", "startMs": 200, "endMs": 400}, {"text": " si.", "startMs": 400, "endMs": 900}]
prism.apply_caption_fixes(captions, {"kok di si": "kondisi"})
if [(c["text"], c["startMs"], c["endMs"]) for c in captions] != [(" kondisi.", 0, 900)]:
    print(f"got {captions}", file=sys.stderr)
    sys.exit(1)
print("OK: plan captionFixes respell caption runs, keep timing, punctuation and flags, report unknown keys")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "doctor.py: dependency report"
import json, subprocess, sys
from pathlib import Path
proc = subprocess.run([sys.executable, "-I", f"{sys.argv[1]}/prism.py", "--root", str(Path(sys.argv[2]) / "doctor-root"),
                       "doctor", "--json"], capture_output=True, text=True)
data = json.loads(proc.stdout)
names = [c["name"] for c in data["checks"]]
required = [c for c in data["checks"] if c["need"] == "required"]
bad = [c for c in data["checks"] if not c["ok"] and not c["fix"]]
if data["os"] not in ("mac", "linux", "windows") or len(required) != 3 or bad or proc.returncode != (0 if all(c["ok"] for c in required) else 1):
    print(f"doctor: rc {proc.returncode} {names} missing fixes {bad}", file=sys.stderr)
    sys.exit(1)
missing = [c["name"] for c in data["checks"] if not c["ok"]]
print(f"OK: prism.py doctor checks {len(names)} dependencies on {data['os']} (missing here: {', '.join(missing) or 'none'})")
PYCHECK
"$PY" - "$ROOT/scripts" <<'PYCHECK' || fail "process_captions.py: hyphenated words"
import sys
sys.path.insert(0, sys.argv[1])
import process_captions as pc
said = [" gue", " minum", " -minum", " kayak", " gini.", " -nah", " resting", " high", " -rate,", " Bener", " -bener", " 64", " %", " kira", " %"]
words = [{"text": t, "startMs": i * 300, "endMs": i * 300 + 250, "confidence": 0.9 - i / 100} for i, t in enumerate(said)]
got = pc.join_hyphen_parts(words)
text = [w["text"] for w in got]
want = [" gue", " minum-minum", " kayak", " gini.", " -nah", " resting", " high-rate,", " Bener-bener", " 64%", " kira", " %"]
minum = got[1]
if text != want or (minum["startMs"], minum["endMs"]) != (300, 850) or minum["confidence"] != words[2]["confidence"]:
    print(f"got {text} {minum}", file=sys.stderr)
    sys.exit(1)
print("OK: process_captions.py glues Whisper's '-minum' and '64 %' parts onto the word before")
PYCHECK
"$PY" - "$ROOT/scripts" "$DEV_DIR/out/unit" <<'PYCHECK' || fail "prism.py: cover frame picks the clip's main camera angle"
import subprocess, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import prism
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
host, guest = "testsrc2=s=320x180:r=25", "smptehdbars=s=320x180:r=25"
cuts = [(host, 3), (guest, 5), (host, 2), (guest, 4)]
args = [a for src, sec in cuts for a in ("-f", "lavfi", "-i", f"{src}:d={sec}")]
concat = "".join(f"[{i}:v]" for i in range(len(cuts))) + f"concat=n={len(cuts)}:v=1"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args, "-filter_complex", concat, "-pix_fmt", "yuv420p", str(out / "angles.mp4")], check=True)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"{host}:d=6", "-pix_fmt", "yuv420p", str(out / "one-angle.mp4")], check=True)
pick = prism.subject_window(prism.probe_luma(out / "angles.mp4"), [(0.0, 14.0)])
if not pick or not (3.0 <= pick[0] < 3.6 and pick[0] + pick[1] <= 8.0 and abs(pick[2] - 9 / 14) < 0.05):
    print(f"expected the 3-8s guest shot (9/14 of the clip), got {pick}", file=sys.stderr)
    sys.exit(1)
trimmed = prism.subject_window(prism.probe_luma(out / "angles.mp4"), [(0.0, 1.0), (6.0, 14.0)])
if not trimmed or not 10.0 <= trimmed[0] < 10.6:
    print(f"with 1-6s cut away the longest guest stretch left is 10-14s, got {trimmed}", file=sys.stderr)
    sys.exit(1)
single = prism.subject_window(prism.probe_luma(out / "one-angle.mp4"), [(0.0, 6.0)])
if single is not None:
    print(f"a single-angle video keeps the opening frame, got {single}", file=sys.stderr)
    sys.exit(1)
print(f"OK: cover frame follows the main camera angle ({pick[0]:.2f}s +{pick[1]:.2f}s, {pick[2]:.0%})")
PYCHECK

step "2/7 Fixtures: 9s silent narration, hero photo, 12s talking-head clip + cover frame"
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
mkdir -p "$DEV_DIR/public/evidence"
"$PY" -I - "$DEV_DIR/public/evidence/hero.png" <<'PYEOF'
import struct, sys, zlib
w, h = 320, 240
rows = b"".join(b"\x00" + bytes(v for x in range(w) for v in (40 + x * 120 // w, 34 + y * 60 // h, 28)) for y in range(h))
def chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")
open(sys.argv[1], "wb").write(png)
PYEOF
echo "OK: dev/public/evidence/hero.png"
mkdir -p "$DEV_DIR/public/clip"
if [[ ! -s "$DEV_DIR/public/clip/talk.mp4" ]]; then
  ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=1080x1920:rate=30" -f lavfi -i "sine=frequency=220:sample_rate=48000" \
    -t 12 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$DEV_DIR/public/clip/talk.mp4" \
    || fail "ffmpeg could not synthesize the clip fixture"
fi
ffmpeg -loglevel error -y -ss 2 -i "$DEV_DIR/public/clip/talk.mp4" -frames:v 1 "$DEV_DIR/public/clip/cover-frame.jpg" \
  || fail "ffmpeg could not extract the clip cover frame"
echo "OK: dev/public/clip/talk.mp4 + cover-frame.jpg"
"$PY" -I "$ROOT/scripts/generate_sfx.py" --out-dir "$DEV_DIR/public/sfx" >/dev/null || fail "generate_sfx.py failed"
echo "OK: dev/public/sfx/"

step "3/7 Plan validator"
TIMELINE=(--timeline "$DEV_DIR/fixtures/clip.timeline.json")
for plan in "$DEV_DIR"/fixtures/*.plan.json; do
  "$PY" -I "$ROOT/scripts/validate_plan.py" "$plan" --public-dir "$DEV_DIR/public" --strict \
    $([[ "$(basename "$plan")" == clip* ]] && printf '%s ' "${TIMELINE[@]}")
done
for plan in "$DEV_DIR"/fixtures/invalid/*.plan.json; do
  if "$PY" -I "$ROOT/scripts/validate_plan.py" "$plan" --public-dir "$DEV_DIR/public" \
    $([[ "$(basename "$plan")" == clip* ]] && printf '%s ' "${TIMELINE[@]}") >/dev/null 2>&1; then
    fail "validator accepted broken fixture $(basename "$plan")"
  fi
  echo "OK: rejected $(basename "$plan")"
done

step "4/7 Scaffold engines into dev/src (same path users get)"
"$PY" -I "$ROOT/scripts/scaffold_casefile.py" "$DEV_DIR/src" --force
"$PY" -I "$ROOT/scripts/scaffold_diorama.py" "$DEV_DIR/src" --force
"$PY" -I "$ROOT/scripts/scaffold_3d_pack.py" "$DEV_DIR/src" --force
"$PY" -I "$ROOT/scripts/scaffold_clip.py" "$DEV_DIR/src" --force

step "5/7 Link shared runtime + strict tsc"
"$PY" -I "$ROOT/scripts/setup_runtime.py" --link "$DEV_DIR"
TSC="$DEV_DIR/node_modules/.bin/tsc"
[[ -x "$TSC" ]] || fail "tsc not found in shared runtime ($TSC)"
"$TSC" --noEmit -p "$DEV_DIR/tsconfig.json"
echo "OK: templates typecheck (strict)"

step "6/7 Render stills"
if [[ "$RENDER" -eq 0 ]]; then
  echo "SKIP: pass --render to render one still per composition into dev/out/"
else
  mkdir -p "$DEV_DIR/out"
  cd "$DEV_DIR"
  for comp in CasefileVertical:150 CasefileWide:150 CasefileCover:0 CasefileFrontpageVertical:0 CasefileFrontpageThumb:0 CasefilePosterVertical:0 CasefilePosterThumb:0 CasefileBoardNoCards:0 DioramaVertical:60 DioramaCover:0 Visual3D:60 ClipVertical:20 ClipVertical:160 ClipWide:200 ClipSquare:100 ClipCover:0 ClipCoverType:0 ClipThumb:0; do
    id="${comp%%:*}"
    frame="${comp##*:}"
    name="$id"
    [[ "$id" == ClipVertical ]] && name="$id-$frame"
    rm -f "out/$name.png"
    if ! npx remotion still src/index.ts "$id" "out/$name.png" --frame="$frame" --log=error \
      ${REMOTION_GL:+--gl="$REMOTION_GL"} >"out/$name.log" 2>&1 \
      || [[ ! -s "out/$name.png" ]]; then
      cat "out/$name.log" >&2
      fail "render $name"
    fi
    rm -f "out/$name.log"
    echo "OK: dev/out/$name.png"
  done
fi

step "7/7 prism.py end-to-end"
if [[ "$E2E" -eq 0 ]]; then
  echo "SKIP: pass --e2e to run new -> run (draft guard) -> run --accept-draft for both engines"
else
  E2E_DIR="$DEV_DIR/out/e2e"
  rm -rf "$E2E_DIR"
  mkdir -p "$E2E_DIR"
  cat >"$E2E_DIR/script.txt" <<'TXT'
[intrigue]
Malam itu stasiun sepi.
[twist]
Kereta terakhir sudah berangkat.
[punchline]
Tidak ada yang tahu ke mana dia pergi.
TXT
  ffmpeg -loglevel error -y -f lavfi -i "sine=frequency=180:duration=8" \
    -af "volume=0.3,tremolo=f=4:d=0.8" "$E2E_DIR/vo.wav" || fail "ffmpeg could not synthesize the e2e voiceover"
  PRISM=("$PY" -I "$ROOT/scripts/prism.py" --root "$E2E_DIR/prism-clips")
  for engine in casefile diorama; do
    slug="e2e-$engine"
    "${PRISM[@]}" new "$slug" --engine "$engine" --script "$E2E_DIR/script.txt" --vo "$E2E_DIR/vo.wav" \
      --title "Jejak Kereta Terakhir" >/dev/null
    set +e
    "${PRISM[@]}" run "$slug" >"$E2E_DIR/$engine-1.log" 2>&1
    rc=$?
    set -e
    if [[ "$rc" -ne 3 ]]; then
      cat "$E2E_DIR/$engine-1.log" >&2
      fail "$engine: expected exit 3 (plan needed), got $rc"
    fi
    if ! "${PRISM[@]}" run "$slug" --accept-draft >"$E2E_DIR/$engine-2.log" 2>&1; then
      cat "$E2E_DIR/$engine-2.log" >&2
      fail "$engine: pipeline failed"
    fi
    ready="$E2E_DIR/prism-clips/$slug/ready-to-upload"
    for f in "$slug.mp4" cover.png subtitles.srt publish-kit.md; do
      [[ -s "$ready/$f" ]] || fail "$engine: missing deliverable $f"
    done
    "${PRISM[@]}" run "$slug" >"$E2E_DIR/$engine-3.log" 2>&1 || fail "$engine: resume run failed"
    [[ "$(grep -c 'up to date, skipped' "$E2E_DIR/$engine-3.log")" -ge 5 ]] || fail "$engine: resume did not skip finished stages"
    echo "OK: prism.py $engine -> $ready"
    if [[ "$engine" == casefile ]]; then
      "$PY" -I "$ROOT/scripts/score_highlights.py" "$ready/subtitles.srt" --min-sec 2 --max-sec 6 --top 2 --no-text \
        | grep -q "^#1 " || fail "score_highlights.py found no window in the e2e transcript"
      echo "OK: score_highlights.py shortlisted the e2e transcript"
    fi
  done

  "${PRISM[@]}" history | grep -q "e2e-casefile" || fail "prism.py history does not list the delivered episode"
  "${PRISM[@]}" new e2e-casefile-2 --engine casefile --script "$E2E_DIR/script.txt" --vo "$E2E_DIR/vo.wav" \
    --title "Jejak Kedua" >/dev/null
  set +e
  "${PRISM[@]}" run e2e-casefile-2 --until plan >"$E2E_DIR/casefile-rotation.log" 2>&1
  rc=$?
  set -e
  [[ "$rc" -eq 3 ]] || { cat "$E2E_DIR/casefile-rotation.log" >&2; fail "casefile-2: expected exit 3 at plan, got $rc"; }
  "$PY" - "$E2E_DIR/prism-clips" <<'PYCHECK' || fail "second episode draft reused the first episode's look"
import json, sys
from pathlib import Path
root = Path(sys.argv[1])
def looks(slug):
    data = root / slug / "remotion-project" / "src" / "data"
    return (json.loads((data / "plan.json").read_text())["visualStyle"], json.loads((data / "cover.json").read_text())["coverStyle"])
first, second = looks("e2e-casefile"), looks("e2e-casefile-2")
print(f"OK: ledger rotation {first} -> {second}")
sys.exit(0 if first[0] != second[0] and first[1] != second[1] else 1)
PYCHECK

  # Clip engine (Workflow A/B) needs real speech + local Whisper: macOS `say` or espeak-ng, and the openai-whisper CLI.
  tts() {
    local out="$1" text="$2"
    if command -v say >/dev/null 2>&1; then
      say -v Damayanti -o "$out.aiff" "$text" 2>/dev/null || say -o "$out.aiff" "$text"
      ffmpeg -loglevel error -y -i "$out.aiff" -ar 22050 -ac 1 "$out" && rm -f "$out.aiff"
    else
      espeak-ng -v id -s 150 -w "$out.raw.wav" "$text"
      ffmpeg -loglevel error -y -i "$out.raw.wav" -ar 22050 -ac 1 "$out" && rm -f "$out.raw.wav"
    fi
  }
  if { command -v say >/dev/null 2>&1 || command -v espeak-ng >/dev/null 2>&1; } && command -v whisper >/dev/null 2>&1; then
    CLIP_DIR="$E2E_DIR/clip-src"
    mkdir -p "$CLIP_DIR"
    tts "$CLIP_DIR/a.wav" "Ada tiga langkah sederhana supaya video kamu lebih rapi."
    tts "$CLIP_DIR/b.wav" "Pertama, potong jeda yang terlalu panjang."
    ffmpeg -loglevel error -y -i "$CLIP_DIR/a.wav" -f lavfi -t 1.6 -i anullsrc=r=22050:cl=mono -i "$CLIP_DIR/b.wav" \
      -filter_complex "[0][1][2]concat=n=3:v=0:a=1[a]" -map "[a]" "$CLIP_DIR/speech.wav"
    dur="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$CLIP_DIR/speech.wav")"
    ffmpeg -loglevel error -y -f lavfi -i "testsrc2=size=1280x720:rate=30" -i "$CLIP_DIR/speech.wav" -t "$dur" \
      -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$CLIP_DIR/talk.mp4"
    "$PY" -I "$ROOT/scripts/init_brand.py" --brands-dir "$E2E_DIR/prism-clips/_brands" --slug e2e-brand \
      --channel-name "Kanal Contoh" --handle "@kanalcontoh" --archetype podcast-hype --theme emerald-bounce \
      --cta-text "Simpan buat nanti" >/dev/null || fail "init_brand.py failed"
    "${PRISM[@]}" new e2e-clip --engine clip --source "$CLIP_DIR/talk.mp4" --title "Tiga Langkah Biar Rapi" \
      --whisper-model tiny --bgm-mood documentary-minimal --brand e2e-brand >/dev/null
    set +e
    "${PRISM[@]}" run e2e-clip >"$E2E_DIR/clip-1.log" 2>&1
    rc=$?
    set -e
    if [[ "$rc" -ne 3 ]] || ! grep -q "INPUT NEEDED \[plan\]" "$E2E_DIR/clip-1.log"; then
      cat "$E2E_DIR/clip-1.log" >&2
      fail "clip: expected exit 3 at plan, got $rc"
    fi
    clip_data="$E2E_DIR/prism-clips/e2e-clip/remotion-project/src/data"
    grep -q '"channelHandle": "@kanalcontoh"' "$clip_data/plan.json" || fail "clip: draft ignored the brand handle"
    grep -q '"themePreset": "emerald-bounce"' "$clip_data/plan.json" || fail "clip: draft ignored the brand theme"
    if ! "${PRISM[@]}" run e2e-clip --accept-draft >"$E2E_DIR/clip-2.log" 2>&1; then
      cat "$E2E_DIR/clip-2.log" >&2
      fail "clip: pipeline failed"
    fi
    for f in e2e-clip.mp4 cover.png subtitles.srt publish-kit.md; do
      [[ -s "$E2E_DIR/prism-clips/e2e-clip/ready-to-upload/$f" ]] || fail "clip: missing deliverable $f"
    done
    echo "OK: prism.py clip -> reframed, cleaned, cut, transcribed, drafted, rendered with the clip engine"
    heard="$("$PY" - "$clip_data" <<'PYCHECK'
import json, re, sys
from pathlib import Path
data = Path(sys.argv[1])
words = [re.sub(r"[^\w-]", "", c["text"]).lower() for c in json.loads((data / "timeline-synced.json").read_text())["captions"]]
word = next(w for w in words if len(w) > 3)
plan = json.loads((data / "plan.json").read_text())
plan["captionFixes"] = {word: "XFIXEDX"}
(data / "plan.json").write_text(json.dumps(plan, indent=2))
print(word)
PYCHECK
)"
    if ! "${PRISM[@]}" run e2e-clip >"$E2E_DIR/clip-fix.log" 2>&1; then
      cat "$E2E_DIR/clip-fix.log" >&2
      fail "clip: captionFixes run failed"
    fi
    grep -q "XFIXEDX" "$E2E_DIR/prism-clips/e2e-clip/ready-to-upload/subtitles.srt" \
      || fail "clip: captionFixes {$heard: XFIXEDX} missing from the delivered SRT"
    "$PY" - "$clip_data/plan.json" <<'PYCHECK'
import json, sys
plan = json.loads(open(sys.argv[1]).read())
plan["captionFixes"] = {"zzkatayangtakadazz": "x"}
open(sys.argv[1], "w").write(json.dumps(plan, indent=2))
PYCHECK
    set +e
    "${PRISM[@]}" run e2e-clip >"$E2E_DIR/clip-fix-bad.log" 2>&1
    rc=$?
    set -e
    [[ "$rc" -eq 1 ]] && grep -q "not found in the captions" "$E2E_DIR/clip-fix-bad.log" \
      || { cat "$E2E_DIR/clip-fix-bad.log" >&2; fail "clip: an unknown captionFixes key should stop the plan stage"; }
    echo "OK: plan.json captionFixes respell the delivered captions ($heard -> XFIXEDX); unknown keys stop the run"

    tts "$CLIP_DIR/c.wav" "Rahasianya sederhana. Cukup dua puluh menit saja, dan kamu bangun lebih segar."
    tts "$CLIP_DIR/d.wav" "Jadi mulai besok, pasang alarm dua puluh menit dan rasakan bedanya."
    ffmpeg -loglevel error -y -i "$CLIP_DIR/talk.mp4" -f lavfi -i "testsrc2=size=1280x720:rate=30" -i "$CLIP_DIR/c.wav" \
      -i "$CLIP_DIR/d.wav" -filter_complex \
      "[0:a]aresample=48000[a0];[2:a]aresample=48000,apad=pad_dur=1.2[a1];[3:a]aresample=48000,apad=pad_dur=0.8[a2];[a0][a1][a2]concat=n=3:v=0:a=1[a]" \
      -map 1:v -map "[a]" -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac "$CLIP_DIR/long.mp4"
    set +e
    "${PRISM[@]}" batch e2e-batch --source "$CLIP_DIR/long.mp4" --count 2 --min-sec 2 --max-sec 12 \
      --whisper-model tiny >"$E2E_DIR/batch-1.log" 2>&1
    rc=$?
    set -e
    [[ "$rc" -eq 3 ]] || { cat "$E2E_DIR/batch-1.log" >&2; fail "batch: expected exit 3 for the picks, got $rc"; }
    "$PY" - "$E2E_DIR/prism-clips/e2e-batch" <<'PYCHECK' || fail "batch: shortlist had fewer than 2 windows"
import json, sys
from pathlib import Path
ep = Path(sys.argv[1])
cands = json.loads((ep / "highlight-candidates.json").read_text())
picks = [{"startTime": c["startTime"], "endTime": c["endTime"], "suggestedHookTitle": f"Pilihan {i + 1}"} for i, c in enumerate(cands[:2])]
(ep / "highlights.json").write_text(json.dumps(picks))
sys.exit(0 if len(picks) == 2 else 1)
PYCHECK
    if ! "${PRISM[@]}" batch e2e-batch --accept-draft >"$E2E_DIR/batch-2.log" 2>&1; then
      cat "$E2E_DIR/batch-2.log" >&2
      fail "batch: clips failed"
    fi
    for n in 01 02; do
      [[ -s "$E2E_DIR/prism-clips/e2e-batch-$n/ready-to-upload/e2e-batch-$n.mp4" ]] || fail "batch: clip $n not delivered"
    done
    "$PY" - "$E2E_DIR/prism-clips/e2e-batch/index.html" <<'PYCHECK' || fail "batch: index.html report"
import re, sys
from pathlib import Path
from urllib.parse import unquote
report = Path(sys.argv[1])
page = report.read_text()
refs = re.findall(r'(?:src|href|poster)="([^"]+)"', page)
missing = [r for r in refs if not (report.parent / unquote(r)).is_file()]
if page.count("<article>") != 2 or page.count("QA PASS") != 2 or len(refs) < 10 or missing:
    print(f"{page.count('<article>')} cards, {page.count('QA PASS')} QA PASS, {len(refs)} links, missing {missing}", file=sys.stderr)
    sys.exit(1)
print(f"OK: batch report links {len(refs)} files for 2 clips")
PYCHECK
    set +e
    "${PRISM[@]}" batch e2e-batch-again --source "$CLIP_DIR/long.mp4" --count 1 --min-sec 2 --max-sec 12 \
      --whisper-model tiny >"$E2E_DIR/batch-3.log" 2>&1
    set -e
    [[ "$(grep -c 'already clipped from this source' "$E2E_DIR/batch-3.log")" -eq 2 ]] \
      || { cat "$E2E_DIR/batch-3.log" >&2; fail "batch: a second batch did not exclude the clipped sections"; }
    echo "OK: prism.py batch -> 2 clips delivered, re-batch skips their sections"
  else
    echo "SKIP: clip e2e needs macOS 'say' or espeak-ng, and the 'whisper' CLI (pipx install openai-whisper)"
  fi
fi

printf '\nALL CHECKS PASSED\n'
