#!/usr/bin/env python3
"""
Prism Cut orchestrator: one resumable command chain per video, for every workflow.

Engines and their stages (a stage reruns only when its inputs change):

  casefile / diorama  (Workflow C: script or your own VO -> faceless story video)
    setup     link shared runtime, scaffold engine, write Root.tsx/index.ts, offline SFX
    audio     generate_tts.py -> public/audio/{narration,ambient-pad}.wav, storyboard, captions
    plan      first run: write a timed DRAFT src/data/plan.json + cover.json and STOP (exit 3)
    validate  validate_plan.py + strict tsc; refuses an untouched draft unless --accept-draft
    render / qa / deliver

  clip  (Workflow A: your talking-head video; Workflow B: a YouTube/podcast URL)
    setup     link shared runtime, scaffold the 3D pack (HookColdOpen, Prism3DVisual), offline SFX
    source    URL: subtitles (or audio + transcribe.py) -> score_highlights.py shortlist -> STOP (exit 3)
              until src/data/highlights.json picks a clip -> section-only download.
              Then smart_crop.py when the source aspect differs from the target.
    clean     enhance_audio.py (-14 LUFS) + detect_cuts.py (silence cut list)
    captions  transcribe.py on the cleaned clip -> process_captions.py -> sync_timeline.py (+ edited SRT)
    compose   STOP (exit 3) until src/Root.tsx registers the "Story" and "Cover" compositions
    validate  strict tsc
    render / qa / deliver

  render    npx remotion render Story + still Cover (+ Thumbnail when Root.tsx registers one)
  qa        verify_render.py (black/frozen frames, A/V parity, loudness) + contact sheet
  deliver   ready-to-upload/: mp4, cover, thumbnail, srt, chapters (story engines), publish-kit.md

Usage:
    python scripts/prism.py new jejak-tugu --engine casefile --script script.txt --title "Jejak Terakhir di Stasiun Tugu"
    python scripts/prism.py new tips-diet --engine clip --source talk.mp4 --language id --keywords "gratis,3 langkah"
    python scripts/prism.py new podcast-ep12 --engine clip --url "https://youtu.be/..." --language id
    python scripts/prism.py run <slug>            # exit 3 = author the plan / pick the highlight / write Root.tsx
    python scripts/prism.py run <slug> --from render
    python scripts/prism.py status <slug>
"""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = SKILL_ROOT / "scripts"
TEMPLATES = SKILL_ROOT / "templates"

STORY_STAGES = ("setup", "audio", "plan", "validate", "render", "qa", "deliver")
CLIP_STAGES = ("setup", "source", "clean", "captions", "compose", "validate", "render", "qa", "deliver")
ALL_STAGES = tuple(dict.fromkeys(STORY_STAGES + CLIP_STAGES))

ENGINES = {
    "casefile": {"scaffold": "scaffold_casefile.py", "dir": "casefile", "template": "prism-casefile", "aspects": ("9:16", "16:9")},
    "diorama": {"scaffold": "scaffold_diorama.py", "dir": "diorama", "template": "prism-diorama", "aspects": ("9:16",)},
    "clip": {"scaffold": "scaffold_3d_pack.py", "dir": "prism3d", "template": "prism-3d-pack", "aspects": ("9:16", "4:5", "1:1", "16:9")},
}
ASPECTS = {"9:16": (1080, 1920), "4:5": (1080, 1350), "1:1": (1080, 1080), "16:9": (1920, 1080)}
BGM_MOODS = ("warm-piano", "tense-pulse", "hopeful-dawn", "documentary-minimal")
DEFAULT_MOOD = {"casefile": "tense-pulse", "diorama": "warm-piano", "clip": "documentary-minimal"}
CROP_MODES = ("auto", "face-track", "podcast-split", "center")
VIDEO_EXTS = (".mp4", ".mov", ".mkv", ".webm", ".m4v")
AUDIO_EXTS = (".m4a", ".mp3", ".opus", ".webm", ".wav", ".aac", ".ogg")
FPS = 30
LEDGER_NAME = "_ledger.json"
ROOT_TEMPLATE_VERSION = "1"

EXIT_OK = 0
EXIT_FAIL = 1
EXIT_NEEDS_INPUT = 3

CASEFILE_STYLES = ("noir-crime", "keraton-manuscript", "cold-archive", "sepia-folklore")
# fullbleed-poster first: it reads well without cards or a hero photo, so the draft cover is never an empty board.
CASEFILE_COVERS = ("fullbleed-poster", "archive-frontpage", "evidence-board")
DIORAMA_ROTATION = (
    ("rainy-window", "midnight-rain", "dolly-push-in", "look-window", "weary"),
    ("warm-cafe", "amber-cafe", "medium-hero", "seated-slump", "masked-smile"),
    ("quiet-balcony", "twilight-rose", "slow-orbit-rise", "quiet-stand", "calm"),
    ("night-station", "storm-indigo", "over-shoulder", "quiet-stand", "weary"),
    ("river-bridge", "moonlit-teal", "crane-reveal", "reach-warmth", "hopeful"),
    ("dawn-horizon", "golden-dawn", "wide-diorama", "quiet-stand", "hopeful"),
)


class StageError(Exception):
    """A stage failed; message is shown to the user."""


class NeedsInput(Exception):
    """The agent must author something (plan, highlight pick, composition) before the pipeline can continue."""


class Project:
    def __init__(self, root: Path, slug: str) -> None:
        self.slug = slug
        self.dir = (root / slug).resolve()
        self.state_file = self.dir / "prism.json"
        self.rp = self.dir / "remotion-project"
        self.src = self.rp / "src"
        self.data = self.src / "data"
        self.public = self.rp / "public"
        self.audio = self.public / "audio"
        self.out = self.rp / "out"
        self.ready = self.dir / "ready-to-upload"
        self.raw = self.dir / "raw-archive"
        self.state: dict = {}

    plan_file = property(lambda self: self.data / "plan.json")
    cover_file = property(lambda self: self.data / "cover.json")
    captions_file = property(lambda self: self.data / "captions.json")
    storyboard_file = property(lambda self: self.audio / "storyboard.json")
    root_tsx = property(lambda self: self.src / "Root.tsx")

    @property
    def engine(self) -> str:
        return self.state["engine"]

    @property
    def stages(self) -> tuple[str, ...]:
        return CLIP_STAGES if self.engine == "clip" else STORY_STAGES

    def load(self) -> None:
        if not self.state_file.is_file():
            raise StageError(f"No Prism project at {self.dir} (run: prism.py new {self.slug} ...)")
        self.state = json.loads(self.state_file.read_text(encoding="utf-8"))

    def save(self) -> None:
        self.state_file.write_text(json.dumps(self.state, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fingerprint(*parts: object) -> str:
    """Content hash of small files/dirs and values; large media is keyed by size + mtime (see media())."""
    h = hashlib.sha256()
    for part in parts:
        if isinstance(part, Path):
            files = sorted(p for p in part.rglob("*") if p.is_file()) if part.is_dir() else [part]
            for f in files:
                h.update(str(f.name).encode())
                h.update(f.read_bytes() if f.is_file() else b"<missing>")
        else:
            h.update(json.dumps(part, sort_keys=True, default=str).encode())
    return h.hexdigest()[:16]


def media(path: Path) -> str:
    if not path.is_file():
        return f"{path.name}:<missing>"
    st = path.stat()
    return f"{path.name}:{st.st_size}:{int(st.st_mtime)}"


def file_hash(path: Path) -> str | None:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16] if path.is_file() else None


def run(cmd: list, cwd: Path | None = None) -> None:
    printable = " ".join(str(c) for c in cmd)
    print(f"  $ {printable}")
    proc = subprocess.run([str(c) for c in cmd], cwd=str(cwd) if cwd else None)
    if proc.returncode != 0:
        raise StageError(f"command failed (exit {proc.returncode}): {printable}")


def py(script: str, *args: object) -> list:
    return [sys.executable, "-I", str(SCRIPTS / script), *args]


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def read_json(path: Path) -> object:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise StageError(f"missing file: {path}")
    except json.JSONDecodeError as exc:
        raise StageError(f"{path} is not valid JSON (line {exc.lineno}, column {exc.colno}): {exc.msg}")


def probe_size(path: Path) -> tuple[int, int]:
    proc = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:stream_side_data=rotation",
         "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    if proc.returncode != 0:
        raise StageError(f"ffprobe could not read {path}: {proc.stderr.strip()[-300:]}")
    streams = json.loads(proc.stdout).get("streams") or []
    if not streams:
        raise StageError(f"{path} has no video stream")
    w, h = int(streams[0]["width"]), int(streams[0]["height"])
    rotation = next((abs(int(d.get("rotation", 0))) for d in streams[0].get("side_data_list", []) if "rotation" in d), 0)
    return (h, w) if rotation in (90, 270) else (w, h)


# ---------------------------------------------------------------- generated Root.tsx (story engines)

def root_tsx(engine: str, aspect: str) -> str:
    width, height = ASPECTS[aspect]
    if engine == "casefile":
        imports = (
            'import { PrismCasefileCover, PrismCasefileStory } from "./casefile/PrismCasefileEngine";\n'
            'import type { CasefileCoverProps, CasefileVideoPlan, CasefileWord } from "./casefile/types";\n'
        )
        typing = (
            "const plan: CasefileVideoPlan = {\n"
            '  ...(planJson as Omit<CasefileVideoPlan, "captions">),\n'
            "  captions: captionsJson as CasefileWord[],\n"
            "};\n"
            "const cover = coverJson as CasefileCoverProps;\n"
        )
        story, cover_cmp = "PrismCasefileStory", "PrismCasefileCover"
    else:
        imports = (
            'import { PrismDioramaStory } from "./diorama/PrismDioramaEngine";\n'
            'import { PrismDioramaCover, type DioramaCoverProps } from "./diorama/PrismDioramaCover";\n'
            'import type { DioramaVideoPlan, StoryWord } from "./diorama/types";\n'
        )
        typing = (
            "const plan: DioramaVideoPlan = {\n"
            '  ...(planJson as Omit<DioramaVideoPlan, "captions">),\n'
            "  captions: captionsJson as StoryWord[],\n"
            "};\n"
            "const cover = coverJson as DioramaCoverProps;\n"
        )
        story, cover_cmp = "PrismDioramaStory", "PrismDioramaCover"

    thumbnail = (
        '    <Still id="Thumbnail" component={Cover} width={1280} height={720} />\n' if aspect == "16:9" else ""
    )
    return (
        "// Generated by scripts/prism.py: edit src/data/plan.json and src/data/cover.json, not this file.\n"
        'import React from "react";\n'
        'import { Composition, Still } from "remotion";\n'
        f"{imports}"
        'import planJson from "./data/plan.json";\n'
        'import coverJson from "./data/cover.json";\n'
        'import captionsJson from "./data/captions.json";\n\n'
        f"{typing}\n"
        "const durationInFrames = Math.max(...plan.scenes.map((s) => s.startFrame + s.durationInFrames));\n\n"
        f"const Story: React.FC = () => <{story} {{...plan}} />;\n"
        f"const Cover: React.FC = () => <{cover_cmp} {{...cover}} />;\n\n"
        "export const RemotionRoot: React.FC = () => (\n"
        "  <>\n"
        f'    <Composition id="Story" component={{Story}} durationInFrames={{durationInFrames}} fps={{{FPS}}} width={{{width}}} height={{{height}}} />\n'
        f'    <Still id="Cover" component={{Cover}} width={{{width}}} height={{{height}}} />\n'
        f"{thumbnail}"
        "  </>\n"
        ");\n"
    )


INDEX_TS = 'import { registerRoot } from "remotion";\nimport { RemotionRoot } from "./Root";\n\nregisterRoot(RemotionRoot);\n'

TSCONFIG = {
    "compilerOptions": {
        "target": "ES2022",
        "lib": ["DOM", "DOM.Iterable", "ES2022"],
        "module": "ESNext",
        "moduleResolution": "Bundler",
        "jsx": "react-jsx",
        "strict": True,
        "noEmit": True,
        "resolveJsonModule": True,
        "esModuleInterop": True,
        "isolatedModules": True,
        "skipLibCheck": True,
    },
    "include": ["src/**/*.ts", "src/**/*.tsx"],
}


# ---------------------------------------------------------------- draft plan (story engines)

def read_ledger(root: Path) -> list[dict]:
    path = root / LEDGER_NAME
    if not path.is_file():
        return []
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise StageError(f"{path} is not valid JSON (line {exc.lineno}): fix or delete it")
    return [e for e in doc.get("episodes", []) if isinstance(e, dict) and e.get("slug")]


def episode_record(p: Project) -> dict:
    """What an episode used, so later drafts rotate away from it and clips skip already-cut sections."""
    rec = {
        "slug": p.slug,
        "engine": p.engine,
        "aspect": p.state.get("aspect"),
        "title": p.state.get("title"),
        "at": p.state.get("createdAt", ""),
    }
    if p.engine == "clip":
        rec["url"] = p.state.get("url")
        meta = p.raw / "episode.meta.json"
        if meta.is_file():
            try:
                rec["sourceId"] = json.loads(meta.read_text(encoding="utf-8")).get("id")
            except json.JSONDecodeError:
                pass
        try:
            rec["section"] = chosen_section(p)
        except StageError:
            rec["section"] = None
        return rec
    for name in ("plan.json", "cover.json"):
        try:
            doc = json.loads((p.data / name).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if name == "cover.json":
            for key in ("coverStyle", "stage"):
                if isinstance(doc.get(key), str):
                    rec["coverStage" if key == "stage" else key] = doc[key]
            continue
        if isinstance(doc.get("visualStyle"), str):
            rec["visualStyle"] = doc["visualStyle"]
        scenes = doc.get("scenes")
        if isinstance(scenes, list) and scenes and isinstance(scenes[0], dict) and "stage" in scenes[0]:
            rec["firstStage"] = scenes[0]["stage"]
    return rec


def record_episode(p: Project) -> None:
    root = p.dir.parent
    rec = episode_record(p)
    rec["at"] = now_iso()
    episodes = [e for e in read_ledger(root) if e["slug"] != p.slug] + [rec]
    write_json(root / LEDGER_NAME, {"version": 1, "episodes": episodes})


def episode_history(project: Project) -> list[dict]:
    """Other episodes of the same engine, newest first: the ledger, plus undelivered project folders."""
    root = project.dir.parent
    found = {e["slug"]: e for e in read_ledger(root)}
    for state_file in root.glob("*/prism.json"):
        slug = state_file.parent.name
        if slug in found:
            continue
        other = Project(root, slug)
        try:
            other.load()
        except (StageError, json.JSONDecodeError):
            continue
        if other.state.get("engine") in ENGINES:
            found[slug] = episode_record(other)
    others = [e for e in found.values() if e["slug"] != project.slug and e.get("engine") == project.engine]
    return sorted(others, key=lambda e: e.get("at", ""), reverse=True)


def pick_fresh(options: tuple[str, ...], used: list) -> str:
    """The option never used, else the one used longest ago (`used` is newest first)."""
    return max(options, key=lambda o: used.index(o) if o in used else len(used))


def short_text(text: str, limit: int) -> str:
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0]
    return cut.rstrip(",.;:") + "…"


def normalized_timings(storyboard: dict) -> list[tuple[int, int]]:
    """Contiguous [start, duration] per storyboard scene, from frame 0 to the narration's last frame."""
    scenes = storyboard["scenes"]
    total = int(storyboard["totalDurationInFrames"])
    starts = [0] + [int(sc["startFrame"]) for sc in scenes[1:]]
    ends = starts[1:] + [total]
    return [(s, max(1, e - s)) for s, e in zip(starts, ends)]


def draft_plan(project: Project, storyboard: dict) -> tuple[dict, dict]:
    cfg = project.state
    title = cfg["title"]
    history = episode_history(project)
    used = lambda key: [e.get(key) for e in history if e.get(key)]
    timings = normalized_timings(storyboard)
    words = title.split()
    head, tail = (" ".join(words[:-2]), " ".join(words[-2:])) if len(words) > 2 else (title, "")
    first_text = storyboard["scenes"][0]["text"] if storyboard["scenes"] else title
    subline = short_text(first_text.split(". ")[0], 80)

    if project.engine == "casefile":
        scenes = []
        for idx, (sc, (start, dur)) in enumerate(zip(storyboard["scenes"], timings)):
            data = (
                {"kind": "chapter-title", "chapterLabel": "BAGIAN 01", "title": title}
                if idx == 0
                else {"kind": "quote-manuscript", "quote": short_text(sc["text"], 140)}
            )
            scenes.append({"beatTag": sc["beatTag"], "startFrame": start, "durationInFrames": dur, "data": data})
        plan = {
            "openingTitle": title,
            "visualStyle": pick_fresh(CASEFILE_STYLES, used("visualStyle")),
            "narrationFile": storyboard["narrationFile"],
            "ambientBgmFile": storyboard.get("ambientBgmFile"),
            "enableSfx": True,
            "scenes": scenes,
        }
        cover = {
            "coverStyle": pick_fresh(CASEFILE_COVERS, used("coverStyle")),
            "visualStyle": plan["visualStyle"],
            "headline": head,
            "highlightTail": tail,
            "subline": subline,
        }
        return plan, cover

    rotation = list(DIORAMA_ROTATION)
    first = pick_fresh(tuple(r[0] for r in rotation), used("firstStage"))
    while rotation[0][0] != first:
        rotation.append(rotation.pop(0))
    scenes = []
    for idx, (sc, (start, dur)) in enumerate(zip(storyboard["scenes"], timings)):
        stage, lighting, camera, pose, mood = rotation[idx % len(rotation)]
        scenes.append({
            "beatTag": sc["beatTag"],
            "startFrame": start,
            "durationInFrames": dur,
            "stage": stage,
            "lighting": lighting,
            "camera": camera,
            "characters": [
                {"id": "hero", "role": "hero", "x": 0, "z": 0, "coatColor": "#3B4A6B", "pose": pose, "mood": mood}
            ],
        })
    plan = {
        "openingTitle": title,
        "narrationFile": storyboard["narrationFile"],
        "ambientBgmFile": storyboard.get("ambientBgmFile"),
        "scenes": scenes,
    }
    cover_name = pick_fresh(tuple(r[0] for r in rotation[1:]), used("coverStage"))
    cover_stage = next(r for r in rotation if r[0] == cover_name)
    cover = {
        "headline": head,
        "highlightTail": tail,
        "subline": subline,
        "stage": cover_stage[0],
        "lighting": cover_stage[1],
        "characters": scenes[0]["characters"],
    }
    return plan, cover


def print_scene_table(storyboard: dict) -> None:
    print("  idx | frames      | beat       | text")
    for sc, (start, dur) in zip(storyboard["scenes"], normalized_timings(storyboard)):
        first_words = " ".join(sc["text"].split()[:8])
        print(f"  {sc['index']:>3} | {start:>5}-{start + dur:<5} | {sc['beatTag'][:10]:<10} | {first_words}")


# ---------------------------------------------------------------- shared stages

def stage_setup(p: Project, _args) -> str:
    engine = ENGINES[p.engine]
    fp = fingerprint(p.engine, p.state["aspect"], ROOT_TEMPLATE_VERSION, TEMPLATES / engine["template"])
    if skip(p, "setup", fp):
        return fp
    for d in (p.src, p.data, p.public, p.out, p.ready):
        d.mkdir(parents=True, exist_ok=True)
    run(py("setup_runtime.py", "--link", p.rp))
    run(py(engine["scaffold"], p.src, "--force"))
    if p.engine != "clip":
        p.root_tsx.write_text(root_tsx(p.engine, p.state["aspect"]), encoding="utf-8")
    index_ts = p.src / "index.ts"
    if p.engine != "clip" or not index_ts.exists():
        index_ts.write_text(INDEX_TS, encoding="utf-8")
    tsconfig = p.rp / "tsconfig.json"
    if not tsconfig.exists():
        write_json(tsconfig, TSCONFIG)
    if not (p.public / "sfx").is_dir():
        run(py("generate_sfx.py", "--out-dir", p.public / "sfx"))
    return fp


def stage_validate(p: Project, args) -> str:
    if p.engine == "clip":
        fp = fingerprint(p.src, p.data)
    else:
        fp = fingerprint(p.plan_file, p.cover_file, p.captions_file, p.storyboard_file, SCRIPTS / "validate_plan.py")
        if p.state.get("draftHash") and file_hash(p.plan_file) == p.state["draftHash"]:
            if not args.accept_draft:
                raise NeedsInput(
                    "src/data/plan.json is still the untouched draft. Author the scenes, "
                    "or pass --accept-draft to render the draft as-is."
                )
            p.state["draftHash"] = None
            print("  draft accepted as-is")
    if skip(p, "validate", fp):
        return fp
    if p.engine != "clip":
        storyboard = read_json(p.storyboard_file)
        run(py(
            "validate_plan.py", p.plan_file, "--engine", p.engine, "--captions", p.captions_file,
            "--public-dir", p.public, "--fps", FPS, "--duration", storyboard["totalDurationSec"],
        ))
    tsc = p.rp / "node_modules" / ".bin" / "tsc"
    if not tsc.exists():
        raise StageError(f"tsc not found at {tsc}: rerun with --from setup")
    run([tsc, "--noEmit", "-p", p.rp / "tsconfig.json"])
    return fp


def remotion_gl(engine: str) -> list[str]:
    gl = os.environ.get("REMOTION_GL") or ("angle" if engine == "diorama" else "")
    return [f"--gl={gl}"] if gl else []


def has_composition(p: Project, comp_id: str) -> bool:
    return p.root_tsx.is_file() and f'id="{comp_id}"' in p.root_tsx.read_text(encoding="utf-8")


def stage_render(p: Project, _args) -> str:
    if p.engine == "clip":
        fp = fingerprint(p.src, media(p.public / "raw-clean.mp4"), *[media(f) for f in sorted(p.public.rglob("*")) if f.is_file()])
    else:
        fp = fingerprint(
            p.plan_file, p.cover_file, p.captions_file, p.root_tsx, p.src / ENGINES[p.engine]["dir"],
            media(p.audio / "narration.wav"), media(p.audio / "ambient-pad.wav"),
        )
    if skip(p, "render", fp, outputs=[p.out / "video.mp4", p.out / "cover.png"]):
        return fp
    gl = remotion_gl(p.engine)
    npx = shutil.which("npx")
    if not npx:
        raise StageError("npx not found on PATH (install Node.js 18+)")
    run([npx, "remotion", "render", "src/index.ts", "Story", "out/video.mp4", *gl], cwd=p.rp)
    run([npx, "remotion", "still", "src/index.ts", "Cover", "out/cover.png", *gl], cwd=p.rp)
    thumb = p.out / "thumbnail.png"
    if has_composition(p, "Thumbnail"):
        run([npx, "remotion", "still", "src/index.ts", "Thumbnail", "out/thumbnail.png", *gl], cwd=p.rp)
    elif thumb.exists():
        thumb.unlink()
    return fp


def stage_qa(p: Project, _args) -> str:
    video, cover, thumb = p.out / "video.mp4", p.out / "cover.png", p.out / "thumbnail.png"
    fp = fingerprint(media(video), cover, thumb if thumb.exists() else "no-thumbnail", SCRIPTS / "verify_render.py")
    if skip(p, "qa", fp):
        return fp
    w, h = ASPECTS[p.state["aspect"]]
    cmd = py(
        "verify_render.py", video, "--contact-sheet", p.out / "qa-contact-sheet.png", "--out-json", p.out / "qa.json",
        "--expect-size", f"{w}x{h}", "--expect-fps", FPS,
    )
    if p.engine == "clip":
        cmd += ["--still", str(cover)]
    else:
        plan = read_json(p.plan_file)
        frames = max(sc["startFrame"] + sc["durationInFrames"] for sc in plan["scenes"])
        cmd += ["--expect-duration", f"{frames / FPS:.3f}", "--still", f"{cover}:{w}x{h}"]
    if thumb.exists():
        cmd += ["--still", f"{thumb}:1280x720"]
    try:
        run(cmd)
    except StageError:
        report = read_json(p.out / "qa.json") if (p.out / "qa.json").is_file() else {}
        found = "; ".join(report.get("issues", [])) or "see qa.json"
        raise StageError(f"render QA failed: {found} ({p.out / 'qa-contact-sheet.png'})")
    print(f"  Inspect once: {p.out / 'qa-contact-sheet.png'}")
    return fp


def probe_duration(path: Path) -> float:
    proc = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True, text=True,
    )
    try:
        return float(proc.stdout.strip())
    except ValueError:
        return 0.0


def publish_kit(p: Project, title: str, has_chapters: bool, credits: list[str]) -> str:
    total = probe_duration(p.ready / f"{p.slug}.mp4")
    files = [f"`{p.slug}.mp4`", "`cover.png`"]
    if (p.ready / "thumbnail.png").exists():
        files.append("`thumbnail.png`")
    if (p.ready / "subtitles.srt").exists():
        files.append("`subtitles.srt`")
    lines = [
        f"# {title}",
        "",
        f"- Format: {p.state['aspect']} · {int(total // 60)}:{total % 60:04.1f} · {FPS} fps",
        f"- Engine: {p.engine}",
        f"- Files: {', '.join(files)}",
    ]
    if credits:
        lines += ["", "## Source credits", ""] + [f"- {c}" for c in credits]
    if has_chapters:
        chapters = (p.ready / "chapters.txt").read_text(encoding="utf-8").strip()
        lines += ["", "## Chapters", "", chapters]
    lines += ["", "## Titles", "", "## Description", "", "## Pinned comment", "", "## Hashtags", ""]
    return "\n".join(lines)


def clip_credits(p: Project) -> list[str]:
    meta_file = p.raw / "episode.meta.json"
    if not meta_file.is_file():
        return []
    meta = read_json(meta_file)
    parts = [str(meta.get(k)) for k in ("title", "uploader") if meta.get(k)]
    url = meta.get("webpageUrl") or p.state.get("url")
    return [" · ".join(parts + ([url] if url else []))] if parts or url else []


def stage_deliver(p: Project, _args) -> str:
    fp = fingerprint(p.out / "video.mp4", p.out / "cover.png", p.plan_file if p.engine != "clip" else p.data)
    if skip(p, "deliver", fp):
        return fp
    p.ready.mkdir(parents=True, exist_ok=True)
    shutil.copy2(p.out / "video.mp4", p.ready / f"{p.slug}.mp4")
    shutil.copy2(p.out / "cover.png", p.ready / "cover.png")
    if (p.out / "thumbnail.png").exists():
        shutil.copy2(p.out / "thumbnail.png", p.ready / "thumbnail.png")
    srt = p.out / "subtitles.srt" if p.engine == "clip" else p.audio / "subtitles.srt"
    if srt.exists():
        shutil.copy2(srt, p.ready / "subtitles.srt")

    has_chapters, credits, title = False, [], p.state["title"]
    if p.engine != "clip":
        plan = read_json(p.plan_file)
        title = plan.get("openingTitle", title)
        has_chapters = any(sc.get("chapterTitle") for sc in plan.get("scenes", []))
        if has_chapters:
            run(py("export_chapters.py", "--scenes", p.plan_file, "--fps", FPS, "--out", p.ready / "chapters.txt"))
        credits = sorted({
            sc["data"]["sourceCredit"] for sc in plan.get("scenes", [])
            if isinstance(sc.get("data"), dict) and sc["data"].get("sourceCredit")
        })
    else:
        credits = clip_credits(p)
    kit = p.ready / "publish-kit.md"
    if not kit.exists():
        kit.write_text(publish_kit(p, title, has_chapters, credits) + "\n", encoding="utf-8")
        print(f"  Publish kit facts written: {kit} (fill Titles/Description/Pinned comment/Hashtags)")
    record_episode(p)
    print(f"  Ready to upload: {p.ready}")
    return fp


# ---------------------------------------------------------------- story-engine stages

def stage_audio(p: Project, _args) -> str:
    cfg = p.state
    script = p.dir / "script.txt"
    vo = p.dir / cfg["vo"] if cfg.get("vo") else None
    track = p.dir / cfg["bgmTrack"] if cfg.get("bgmTrack") else None
    fp = fingerprint(
        script, vo or "tts", cfg["voice"], cfg["rate"], cfg["bgmMood"], cfg.get("bgmLufs"), media(track) if track else "pad",
        SCRIPTS / "generate_tts.py", SCRIPTS / "mix_bgm.py",
    )
    if skip(p, "audio", fp):
        return fp
    cmd = py(
        "generate_tts.py", script, "--out-dir", p.audio, "--fps", FPS,
        "--generate-ambient-bgm", "--bgm-mood", cfg["bgmMood"], "--duck-bgm", "--bgm-lufs", cfg.get("bgmLufs", -20.0),
    )
    cmd += ["--vo-file", str(vo)] if vo else ["--voice", cfg["voice"], "--rate", str(cfg["rate"])]
    run(cmd)
    if track:
        run(py("mix_bgm.py", "--voice", p.audio / "narration.wav", "--bgm", track,
               "--level-lufs", cfg.get("bgmLufs", -20.0), "--out", p.audio / "ambient-pad.wav"))
    storyboard = read_json(p.storyboard_file)
    write_json(p.captions_file, storyboard["captions"])
    return fp


def stage_plan(p: Project, args) -> str:
    storyboard = read_json(p.storyboard_file)
    if not p.plan_file.exists():
        plan, cover = draft_plan(p, storyboard)
        write_json(p.plan_file, plan)
        if not p.cover_file.exists():
            write_json(p.cover_file, cover)
        p.state["draftHash"] = file_hash(p.plan_file)
        p.save()
        print(f"  Draft plan written: {p.plan_file}")
        print(f"  Draft cover written: {p.cover_file}")
        print_scene_table(storyboard)
        if args.accept_draft:
            return fingerprint(p.plan_file, p.cover_file)
        raise NeedsInput(
            "Author the story visuals now: replace the draft scene data in src/data/plan.json "
            "(keep startFrame/durationInFrames contiguous) and src/data/cover.json, then run again. "
            "Captions live in src/data/captions.json (never paste them into the plan)."
        )
    if not p.cover_file.exists():
        raise StageError(f"missing {p.cover_file}: write the cover props JSON")
    return fingerprint(p.plan_file, p.cover_file)


# ---------------------------------------------------------------- clip stages (Workflow A / B)

def chosen_section(p: Project) -> str | None:
    if p.state.get("section"):
        return p.state["section"]
    highlights_file = p.data / "highlights.json"
    if not highlights_file.is_file():
        return None
    highlights = read_json(highlights_file)
    if not isinstance(highlights, list) or not highlights or not isinstance(highlights[0], dict):
        raise StageError(f"{highlights_file} must be a non-empty ranked list (rank 1 = the clip to cut)")
    top = highlights[0]
    if not (top.get("startTime") and top.get("endTime")):
        raise StageError(f"{highlights_file}[0] needs startTime and endTime (HH:MM:SS)")
    return f"{top['startTime']}-{top['endTime']}"


def shortlist_highlights(p: Project) -> None:
    """Workflow B stage 1-2: subtitles (or audio + local transcription) -> pre-filter shortlist."""
    candidates = p.data / "highlight-candidates.json"
    transcript = next(iter(sorted(p.raw.glob("episode*.srt"), key=lambda f: (p.state["language"] not in f.name, f.name))), None)
    if transcript is None:
        run(py("fetch_media.py", p.state["url"], "--subs-only", "--sub-langs", f"{p.state['language']},en",
               "--out-dir", p.raw, "--filename", "episode"))
        transcript = next(iter(sorted(p.raw.glob("episode*.srt"), key=lambda f: (p.state["language"] not in f.name, f.name))), None)
    if transcript is None:
        audio = next((f for f in sorted(p.raw.glob("episode.*")) if f.suffix.lower() in AUDIO_EXTS), None)
        if audio is None:
            run(py("fetch_media.py", p.state["url"], "--audio-only", "--out-dir", p.raw, "--filename", "episode"))
            audio = next((f for f in sorted(p.raw.glob("episode.*")) if f.suffix.lower() in AUDIO_EXTS), None)
        if audio is None:
            raise StageError("no subtitles and no audio could be fetched for this URL")
        transcript = p.raw / "episode.captions.json"
        run(py("transcribe.py", audio, "--language", p.state["language"], "--model", p.state.get("whisperModel", "small"),
               "--out", transcript))
    source_id = None
    meta = p.raw / "episode.meta.json"
    if meta.is_file():
        source_id = read_json(meta).get("id")
    done = [
        e for e in episode_history(p)
        if e.get("section") and ((source_id and e.get("sourceId") == source_id) or e.get("url") == p.state["url"])
    ]
    cmd = py("score_highlights.py", transcript, "--top", 8, "--out", candidates)
    for e in done:
        cmd += ["--exclude", e["section"]]
        print(f"  already clipped from this source: {e['section']} ({e['slug']})")
    run(cmd)


def stage_source(p: Project, _args) -> str:
    cfg = p.state
    target_w, target_h = ASPECTS[cfg["aspect"]]
    if cfg.get("url"):
        section = chosen_section(p)
        if section is None:
            shortlist_highlights(p)
            raise NeedsInput(
                "Pick the clip: score ONLY the shortlist above with the 4-factor rubric and write "
                "src/data/highlights.json (ranked list; rank 1 = the clip to cut, with startTime/endTime "
                "HH:MM:SS, suggestedHookTitle, viralReason), then run again."
            )
        fp = fingerprint(cfg["url"], section, cfg["aspect"], cfg["cropMode"])
        if skip(p, "source", fp, outputs=[p.public / cfg.get("workingVideo", "raw.mp4")]):
            return fp
        for old in p.public.glob("raw.*"):
            old.unlink()
        run(py("fetch_media.py", cfg["url"], "--section", section, "--out-dir", p.public, "--filename", "raw"))
        meta = p.public / "raw.meta.json"
        if meta.exists():
            shutil.move(str(meta), str(p.raw / "episode.meta.json"))
        source = next((f for f in sorted(p.public.glob("raw.*")) if f.suffix.lower() in VIDEO_EXTS), None)
        if source is None:
            raise StageError("section download produced no video file in public/")
    else:
        source = p.dir / cfg["source"]
        fp = fingerprint(media(source), cfg["aspect"], cfg["cropMode"])
        if skip(p, "source", fp, outputs=[p.public / cfg.get("workingVideo", "raw.mp4")]):
            return fp
        target = p.public / f"raw{source.suffix.lower()}"
        shutil.copy2(source, target)
        source = target

    src_w, src_h = probe_size(source)
    same_shape = abs(src_w / src_h - target_w / target_h) < 0.02
    if same_shape:
        cfg["workingVideo"] = source.name
    else:
        run(py(
            "smart_crop.py", source, "--mode", cfg["cropMode"], "--width", target_w, "--height", target_h,
            "--out-video", p.public / "raw-reframed.mp4", "--out-track", p.data / "cropTrack.json",
        ))
        cfg["workingVideo"] = "raw-reframed.mp4"
    print(f"  working video: public/{cfg['workingVideo']} ({src_w}x{src_h} -> {target_w}x{target_h})")
    return fp


def stage_clean(p: Project, _args) -> str:
    working = p.public / p.state["workingVideo"]
    fp = fingerprint(media(working), SCRIPTS / "enhance_audio.py", SCRIPTS / "detect_cuts.py")
    if skip(p, "clean", fp, outputs=[p.public / "raw-clean.mp4", p.data / "cuts.json"]):
        return fp
    run(py("enhance_audio.py", working, "--preset", "podcast", "--target-lufs", -14, "--out", p.public / "raw-clean.mp4"))
    run(py("detect_cuts.py", p.public / "raw-clean.mp4", "--fps", FPS, "--out", p.data / "cuts.json"))
    return fp


def stage_captions(p: Project, _args) -> str:
    cfg = p.state
    clean = p.public / "raw-clean.mp4"
    track = p.dir / cfg["bgmTrack"] if cfg.get("bgmTrack") else None
    bed = p.audio / "bgm-bed.wav"
    fp = fingerprint(
        media(clean), p.data / "cuts.json", cfg["language"], cfg.get("keywords"), cfg.get("anchors"), cfg.get("whisperModel"),
        cfg.get("bgmMood"), cfg.get("bgmLufs"), media(track) if track else None, SCRIPTS / "mix_bgm.py",
    )
    wants_bed = bool(track or cfg.get("bgmMood"))
    if skip(p, "captions", fp, outputs=[p.data / "timeline-synced.json"] + ([bed] if wants_bed else [])):
        return fp
    run(py("transcribe.py", clean, "--language", cfg["language"], "--model", cfg.get("whisperModel", "small"),
           "--out", p.captions_file))
    enrich = py("process_captions.py", p.captions_file, "--out", p.data / "captions-enriched.json")
    if cfg.get("keywords"):
        enrich += ["--keywords", cfg["keywords"]]
    run(enrich)
    sync = py(
        "sync_timeline.py", p.data / "captions-enriched.json", "--cuts", p.data / "cuts.json", "--video", clean,
        "--fps", FPS, "--transition-frames", 0, "--out", p.data / "timeline-synced.json",
        "--export-srt", p.out / "subtitles.srt",
    )
    for anchor in cfg.get("anchors") or []:
        sync += ["--anchor", anchor]
    run(sync)
    if wants_bed:
        mix = py("mix_bgm.py", "--voice", clean, "--timeline", p.data / "timeline-synced.json",
                 "--level-lufs", cfg.get("bgmLufs", -20.0), "--out", bed)
        mix += ["--bgm", track] if track else ["--mood", cfg["bgmMood"]]
        run(mix)
    elif bed.exists():
        bed.unlink()
    return fp


def stage_compose(p: Project, _args) -> str:
    missing = [c for c in ("Story", "Cover") if not has_composition(p, c)]
    if missing:
        w, h = ASPECTS[p.state["aspect"]]
        raise NeedsInput(
            f"Write src/Root.tsx registering <Composition id=\"Story\" fps={{{FPS}}} width={{{w}}} height={{{h}}}> and "
            f"<Still id=\"Cover\"> (optional <Still id=\"Thumbnail\" width={{1280}} height={{720}}>); missing: {', '.join(missing)}. "
            "Inputs ready: public/raw-clean.mp4, src/data/timeline-synced.json (cut segments + remapped captions + anchors), "
            "src/data/cuts.json, src/data/cropTrack.json (when reframed), out/subtitles.srt, public/sfx/, src/prism3d/"
            + (", public/audio/bgm-bed.wav (play ONCE from frame 0 at volume 1, no loop: it is already leveled, "
               "ducked and as long as the edited timeline)" if (p.audio / "bgm-bed.wav").exists() else "")
            + ". "
            "Follow SKILL.md Workflow A Step 6 (OffthreadVideo per segment, PrismCaptions, Human-Craft guardrails)."
        )
    return fingerprint(p.src)


STAGE_FUNCS = {
    "setup": stage_setup,
    "audio": stage_audio,
    "plan": stage_plan,
    "source": stage_source,
    "clean": stage_clean,
    "captions": stage_captions,
    "compose": stage_compose,
    "validate": stage_validate,
    "render": stage_render,
    "qa": stage_qa,
    "deliver": stage_deliver,
}


def skip(p: Project, stage: str, fp: str, outputs: list[Path] | None = None) -> bool:
    rec = p.state.get("stages", {}).get(stage, {})
    fresh = rec.get("status") == "done" and rec.get("fingerprint") == fp and stage not in p.state.get("_forced", [])
    if fresh and all(o.exists() for o in outputs or []):
        print("  up to date, skipped")
        return True
    return False


# ---------------------------------------------------------------- commands

def fail(msg: str) -> int:
    print(f"ERROR: {msg}", file=sys.stderr)
    return EXIT_FAIL


def cmd_new(args) -> int:
    p = Project(Path(args.root), args.slug)
    if p.state_file.exists() and not args.force:
        return fail(f"{p.state_file} already exists (use --force to reset its settings)")
    engine = ENGINES[args.engine]
    if args.aspect not in engine["aspects"]:
        return fail(f"{args.engine} supports aspect {', '.join(engine['aspects'])}")

    state = {
        "version": 2,
        "slug": args.slug,
        "title": args.title or args.slug.replace("-", " ").title(),
        "engine": args.engine,
        "aspect": args.aspect,
        "createdAt": now_iso(),
        "stages": {},
    }
    if args.engine == "clip":
        if bool(args.source) == bool(args.url):
            return fail("clip needs exactly one of --source <video file> (Workflow A) or --url <link> (Workflow B)")
        if args.source and not args.source.is_file():
            return fail(f"source video not found: {args.source}")
        if args.section and not args.url:
            return fail("--section only applies to --url (trim a local --source before importing it)")
        state.update({
            "url": args.url,
            "section": args.section,
            "language": args.language,
            "keywords": args.keywords,
            "anchors": args.anchor or [],
            "cropMode": args.crop_mode,
            "whisperModel": args.whisper_model,
        })
    else:
        if not args.script or not args.script.is_file():
            return fail(f"{args.engine} needs --script <script.txt> (got: {args.script})")
        if args.vo and not args.vo.is_file():
            return fail(f"VO file not found: {args.vo}")
        state.update({
            "voice": args.voice,
            "rate": args.rate,
            "bgmMood": args.bgm_mood or DEFAULT_MOOD[args.engine],
            "vo": None,
        })

    if args.bgm and not args.bgm.is_file():
        return fail(f"BGM track not found: {args.bgm}")
    state["bgmLufs"] = args.bgm_lufs
    state["bgmTrack"] = None
    if args.engine == "clip":
        state["bgmMood"] = args.bgm_mood

    p.dir.mkdir(parents=True, exist_ok=True)
    p.raw.mkdir(exist_ok=True)
    if args.bgm:
        state["bgmTrack"] = f"raw-archive/bgm{args.bgm.suffix.lower()}"
        shutil.copy2(args.bgm, p.dir / state["bgmTrack"])
    if args.engine == "clip":
        if args.source:
            state["source"] = f"raw-archive/source{args.source.suffix.lower()}"
            shutil.copy2(args.source, p.dir / state["source"])
    else:
        shutil.copy2(args.script, p.dir / "script.txt")
        if args.vo:
            state["vo"] = f"raw-archive/vo{args.vo.suffix.lower()}"
            shutil.copy2(args.vo, p.dir / state["vo"])

    p.state = state
    p.save()
    root_flag = f" --root {args.root}" if args.root != "prism-clips" else ""
    print(f"Created {p.dir}")
    print(f"Next: python {Path(__file__).name}{root_flag} run {args.slug}")
    return EXIT_OK


def cmd_run(args) -> int:
    p = Project(Path(args.root), args.slug)
    try:
        p.load()
    except StageError as exc:
        return fail(str(exc))
    stages = p.stages
    for flag, value in (("--from", args.from_stage), ("--until", args.until)):
        if value and value not in stages:
            return fail(f"{flag} {value}: {p.engine} stages are {', '.join(stages)}")

    start = stages.index(args.from_stage) if args.from_stage else 0
    end = stages.index(args.until) if args.until else len(stages) - 1
    p.state["_forced"] = list(stages[start:]) if args.from_stage else []
    p.state.setdefault("stages", {})

    for stage in stages[: end + 1]:
        if stages.index(stage) < start and p.state["stages"].get(stage, {}).get("status") == "done":
            continue
        print(f"\n== {stage}")
        try:
            fp = STAGE_FUNCS[stage](p, args)
        except NeedsInput as exc:
            p.state["stages"][stage] = {"status": "needs-input", "at": now_iso()}
            p.state.pop("_forced", None)
            p.save()
            print(f"\nINPUT NEEDED [{stage}]: {exc}")
            return EXIT_NEEDS_INPUT
        except StageError as exc:
            p.state["stages"][stage] = {"status": "failed", "at": now_iso(), "error": str(exc)}
            p.state.pop("_forced", None)
            p.save()
            print(f"\nFAIL [{stage}]: {exc}", file=sys.stderr)
            return EXIT_FAIL
        prev = p.state["stages"].get(stage, {})
        if not (prev.get("status") == "done" and prev.get("fingerprint") == fp and stage not in p.state["_forced"]):
            p.state["stages"][stage] = {"status": "done", "fingerprint": fp, "at": now_iso()}
        if stage in p.state["_forced"]:
            p.state["_forced"].remove(stage)
        p.save()

    p.state.pop("_forced", None)
    p.save()
    print(f"\nDONE: {p.slug} ({stages[end]})")
    return EXIT_OK


def cmd_status(args) -> int:
    p = Project(Path(args.root), args.slug)
    try:
        p.load()
    except StageError as exc:
        return fail(str(exc))
    s = p.state
    origin = s.get("url") or s.get("source") or "script.txt"
    print(f"{s['slug']}: {s['engine']} {s['aspect']} · \"{s['title']}\" · {origin}")
    for stage in p.stages:
        rec = s.get("stages", {}).get(stage, {})
        line = f"  {stage:<9} {rec.get('status', 'pending'):<11} {rec.get('at', '')}"
        if rec.get("error"):
            line += f"  {rec['error']}"
        print(line)
    return EXIT_OK


def cmd_history(args) -> int:
    root = Path(args.root).resolve()
    try:
        episodes = read_ledger(root)
    except StageError as exc:
        return fail(str(exc))
    if args.engine:
        episodes = [e for e in episodes if e.get("engine") == args.engine]
    episodes = sorted(episodes, key=lambda e: e.get("at", ""), reverse=True)[: args.limit]
    if not episodes:
        print(f"No delivered episodes in {root / LEDGER_NAME}")
        return EXIT_OK
    for e in episodes:
        if e["engine"] == "clip":
            looks = " ".join(x for x in (e.get("sourceId") or e.get("url") or "local", e.get("section") or "") if x)
        else:
            looks = " / ".join(x for x in (e.get("visualStyle"), e.get("coverStyle"), e.get("firstStage"), e.get("coverStage")) if x)
        print(f"{e.get('at', '')[:10]}  {e['engine']:<8} {e.get('aspect', ''):<5} {e['slug']:<24} {looks}")
    return EXIT_OK


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Prism Cut orchestrator: resumable new/run/status for Casefile & Diorama story videos (Workflow C) "
        "and talking-head / podcast clips (Workflow A/B)."
    )
    parser.add_argument("--root", default="prism-clips", help="Folder holding all video projects (default: ./prism-clips).")
    sub = parser.add_subparsers(dest="command", required=True)

    new = sub.add_parser("new", help="Create prism-clips/<slug>/.")
    new.add_argument("slug", help="Project folder name, e.g. jejak-tugu")
    new.add_argument("--engine", choices=tuple(ENGINES), required=True,
                     help="casefile / diorama (script -> story video) or clip (talking-head file or podcast URL)")
    new.add_argument("--title", help="Title for covers and the publish kit (default: from slug)")
    new.add_argument("--aspect", choices=tuple(ASPECTS), default="9:16",
                     help="9:16 (default); casefile also 16:9; clip also 4:5, 1:1, 16:9")
    music = new.add_argument_group("background music (pre-leveled, ducked under speech, never looped with gaps)")
    music.add_argument("--bgm-mood", choices=BGM_MOODS,
                       help="Procedural BGM mood (story default: tense-pulse casefile / warm-piano diorama; clip: none unless set)")
    music.add_argument("--bgm", type=Path, help="Your own music track instead, looped seamlessly with crossfades")
    music.add_argument("--bgm-lufs", type=float, default=-20.0,
                       help="BGM loudness in pauses under -14 LUFS speech (default: -20; -24 quieter, -17 louder)")
    story = new.add_argument_group("casefile / diorama")
    story.add_argument("--script", type=Path, help="Plain or [tag]-ged script .txt")
    story.add_argument("--vo", type=Path, help="Your recorded voiceover (.wav/.mp3); skips Edge TTS")
    story.add_argument("--voice", default="id-ID-ArdiNeural", help="Edge TTS voice (default: id-ID-ArdiNeural)")
    story.add_argument("--rate", type=int, default=-6, help="Edge TTS rate delta in percent (default: -6)")
    clip = new.add_argument_group("clip")
    clip.add_argument("--source", type=Path, help="Workflow A: your raw talking-head video")
    clip.add_argument("--url", help="Workflow B: YouTube/podcast URL (subtitles -> shortlist -> section-only download)")
    clip.add_argument("--section", help="Workflow B: skip the shortlist and cut this window, e.g. 00:14:22-00:15:14")
    clip.add_argument("--language", default="id", help="Spoken language code for subtitles/transcription (default: id)")
    clip.add_argument("--keywords", help="Comma-separated words to force-highlight in captions")
    clip.add_argument("--anchor", action="append", help='sync_timeline.py visual cue "cueId:spoken phrase:durationSec" (repeatable)')
    clip.add_argument("--crop-mode", choices=CROP_MODES, default="auto", help="smart_crop.py mode when reframing (default: auto)")
    clip.add_argument("--whisper-model", default="small", help="openai-whisper model for transcribe.py (default: small; whisper.cpp uses $WHISPER_CPP_MODEL)")
    new.add_argument("--force", action="store_true", help="Overwrite an existing prism.json")
    new.set_defaults(func=cmd_new)

    run_p = sub.add_parser("run", help="Run (or resume) the pipeline.")
    run_p.add_argument("slug")
    run_p.add_argument("--from", dest="from_stage", choices=ALL_STAGES, help="Force rerun from this stage onward")
    run_p.add_argument("--until", choices=ALL_STAGES, help="Stop after this stage")
    run_p.add_argument("--accept-draft", action="store_true", help="Story engines: render the auto-drafted plan as-is")
    run_p.set_defaults(func=cmd_run)

    status = sub.add_parser("status", help="Show stage status.")
    status.add_argument("slug")
    status.set_defaults(func=cmd_status)

    hist = sub.add_parser("history", help="List delivered episodes (style rotation + already-clipped sections).")
    hist.add_argument("--engine", choices=tuple(ENGINES))
    hist.add_argument("--limit", type=int, default=20)
    hist.set_defaults(func=cmd_history)

    args = parser.parse_args()
    sys.stdout.reconfigure(line_buffering=True)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
