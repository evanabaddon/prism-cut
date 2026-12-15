#!/usr/bin/env python3
"""
Prism Cut orchestrator: one command from script (or your own VO) to a finished
Casefile / Diorama video, cover, SRT, chapters and publish kit.

Stages (resumable; a stage reruns only when its inputs change):
  setup     link shared runtime, scaffold engine, write Root.tsx/index.ts, offline SFX
  audio     generate_tts.py -> public/audio/{narration,ambient-pad}.wav, storyboard, captions
  plan      first run: write a timed DRAFT src/data/plan.json + cover.json and STOP (exit 3)
  validate  validate_plan.py + strict tsc; refuses an untouched draft unless --accept-draft
  render    npx remotion render (Story) + still (Cover, and Thumbnail for 16:9)
  qa        verify_render.py (black/frozen frames, A/V parity, loudness) + contact sheet
  deliver   ready-to-upload/: mp4, cover, thumbnail, srt, chapters.txt, publish-kit.md

Usage:
    python scripts/prism.py new jejak-tugu --engine casefile --script script.txt --title "Jejak Terakhir di Stasiun Tugu"
    python scripts/prism.py run jejak-tugu          # stops at 'plan' (exit 3) until you author the plan
    python scripts/prism.py run jejak-tugu          # validate -> render -> qa -> deliver
    python scripts/prism.py run jejak-tugu --from render
    python scripts/prism.py status jejak-tugu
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

STAGES = ("setup", "audio", "plan", "validate", "render", "qa", "deliver")
ENGINES = {
    "casefile": {"scaffold": "scaffold_casefile.py", "dir": "casefile", "template": "prism-casefile", "aspects": ("9:16", "16:9")},
    "diorama": {"scaffold": "scaffold_diorama.py", "dir": "diorama", "template": "prism-diorama", "aspects": ("9:16",)},
}
ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080)}
BGM_MOODS = ("warm-piano", "tense-pulse", "hopeful-dawn", "documentary-minimal")
DEFAULT_MOOD = {"casefile": "tense-pulse", "diorama": "warm-piano"}
FPS = 30
ROOT_TEMPLATE_VERSION = "1"

EXIT_OK = 0
EXIT_FAIL = 1
EXIT_NEEDS_PLAN = 3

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


class NeedsPlan(Exception):
    """The plan must be authored before the pipeline can continue."""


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

    @property
    def plan_file(self) -> Path:
        return self.data / "plan.json"

    @property
    def cover_file(self) -> Path:
        return self.data / "cover.json"

    @property
    def captions_file(self) -> Path:
        return self.data / "captions.json"

    @property
    def storyboard_file(self) -> Path:
        return self.audio / "storyboard.json"

    def load(self) -> None:
        if not self.state_file.is_file():
            raise StageError(f"No Prism project at {self.dir} (run: prism.py new {self.slug} ...)")
        self.state = json.loads(self.state_file.read_text(encoding="utf-8"))

    def save(self) -> None:
        self.state_file.write_text(json.dumps(self.state, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fingerprint(*parts: object) -> str:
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


def file_hash(path: Path) -> str | None:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16] if path.is_file() else None


def run(cmd: list[str], cwd: Path | None = None, env: dict | None = None) -> None:
    printable = " ".join(str(c) for c in cmd)
    print(f"  $ {printable}")
    proc = subprocess.run([str(c) for c in cmd], cwd=str(cwd) if cwd else None, env=env)
    if proc.returncode != 0:
        raise StageError(f"command failed (exit {proc.returncode}): {printable}")


def py(script: str, *args: object) -> list[str]:
    return [sys.executable, "-I", str(SCRIPTS / script), *[str(a) for a in args]]


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise StageError(f"missing file: {path}")
    except json.JSONDecodeError as exc:
        raise StageError(f"{path} is not valid JSON (line {exc.lineno}, column {exc.colno}): {exc.msg}")


# ---------------------------------------------------------------- Root.tsx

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


# ---------------------------------------------------------------- draft plan

def previous_episode_choices(project: Project) -> dict:
    """visualStyle / coverStyle / first stage of the most recent other episode, to avoid repeating it."""
    latest: tuple[str, Path] | None = None
    for state_file in project.dir.parent.glob("*/prism.json"):
        if state_file.parent == project.dir:
            continue
        try:
            other = json.loads(state_file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if other.get("engine") != project.state.get("engine"):
            continue
        created = other.get("createdAt", "")
        if latest is None or created > latest[0]:
            latest = (created, state_file.parent)
    if latest is None:
        return {}
    data_dir = latest[1] / "remotion-project" / "src" / "data"
    choices: dict = {}
    for name in ("plan.json", "cover.json"):
        try:
            doc = json.loads((data_dir / name).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        for key in ("visualStyle", "coverStyle", "stage"):
            if isinstance(doc.get(key), str):
                choices[key] = doc[key]
        scenes = doc.get("scenes")
        if isinstance(scenes, list) and scenes and isinstance(scenes[0], dict) and "stage" in scenes[0]:
            choices["firstStage"] = scenes[0]["stage"]
    return choices


def pick_fresh(options: tuple[str, ...], avoid: str | None) -> str:
    for option in options:
        if option != avoid:
            return option
    return options[0]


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
    engine, title = cfg["engine"], cfg["title"]
    prev = previous_episode_choices(project)
    timings = normalized_timings(storyboard)
    words = title.split()
    head, tail = (" ".join(words[:-2]), " ".join(words[-2:])) if len(words) > 2 else (title, "")
    first_text = storyboard["scenes"][0]["text"] if storyboard["scenes"] else title
    subline = short_text(first_text.split(". ")[0], 80)

    if engine == "casefile":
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
            "visualStyle": pick_fresh(CASEFILE_STYLES, prev.get("visualStyle")),
            "narrationFile": storyboard["narrationFile"],
            "ambientBgmFile": storyboard.get("ambientBgmFile"),
            "enableSfx": True,
            "scenes": scenes,
        }
        cover = {
            "coverStyle": pick_fresh(CASEFILE_COVERS, prev.get("coverStyle")),
            "visualStyle": plan["visualStyle"],
            "headline": head,
            "highlightTail": tail,
            "subline": subline,
        }
        return plan, cover

    rotation = list(DIORAMA_ROTATION)
    while rotation[0][0] == prev.get("firstStage") and len(rotation) > 1:
        rotation.append(rotation.pop(0))
    scenes = []
    for idx, (sc, (start, dur)) in enumerate(zip(storyboard["scenes"], timings)):
        stage, lighting, camera, pose, mood = rotation[idx % len(rotation)]
        scenes.append(
            {
                "beatTag": sc["beatTag"],
                "startFrame": start,
                "durationInFrames": dur,
                "stage": stage,
                "lighting": lighting,
                "camera": camera,
                "characters": [
                    {"id": "hero", "role": "hero", "x": 0, "z": 0, "coatColor": "#3B4A6B", "pose": pose, "mood": mood}
                ],
            }
        )
    plan = {
        "openingTitle": title,
        "narrationFile": storyboard["narrationFile"],
        "ambientBgmFile": storyboard.get("ambientBgmFile"),
        "scenes": scenes,
    }
    cover_stage = rotation[1 % len(rotation)]
    cover = {
        "headline": head,
        "highlightTail": tail,
        "subline": subline,
        "stage": cover_stage[0] if cover_stage[0] != prev.get("stage") else rotation[0][0],
        "lighting": cover_stage[1],
        "characters": scenes[0]["characters"],
    }
    return plan, cover


def print_scene_table(storyboard: dict) -> None:
    print("  idx | frames      | beat       | text")
    for sc, (start, dur) in zip(storyboard["scenes"], normalized_timings(storyboard)):
        first_words = " ".join(sc["text"].split()[:8])
        print(f"  {sc['index']:>3} | {start:>5}-{start + dur:<5} | {sc['beatTag'][:10]:<10} | {first_words}")


# ---------------------------------------------------------------- stages

def stage_setup(p: Project, _args) -> str:
    cfg = p.state
    engine = ENGINES[cfg["engine"]]
    fp = fingerprint(cfg["engine"], cfg["aspect"], ROOT_TEMPLATE_VERSION, TEMPLATES / engine["template"])
    if skip(p, "setup", fp):
        return fp
    for d in (p.src, p.data, p.public, p.out, p.ready):
        d.mkdir(parents=True, exist_ok=True)
    run(py("setup_runtime.py", "--link", p.rp))
    run(py(engine["scaffold"], p.src, "--force"))
    (p.src / "Root.tsx").write_text(root_tsx(cfg["engine"], cfg["aspect"]), encoding="utf-8")
    (p.src / "index.ts").write_text(INDEX_TS, encoding="utf-8")
    tsconfig = p.rp / "tsconfig.json"
    if not tsconfig.exists():
        write_json(tsconfig, TSCONFIG)
    if not (p.public / "sfx").is_dir():
        run(py("generate_sfx.py", "--out-dir", p.public / "sfx"))
    return fp


def stage_audio(p: Project, _args) -> str:
    cfg = p.state
    script = p.dir / "script.txt"
    vo = p.dir / cfg["vo"] if cfg.get("vo") else None
    fp = fingerprint(script, vo or "tts", cfg["voice"], cfg["rate"], cfg["bgmMood"], SCRIPTS / "generate_tts.py")
    if skip(p, "audio", fp):
        return fp
    cmd = py(
        "generate_tts.py", script, "--out-dir", p.audio, "--fps", FPS,
        "--generate-ambient-bgm", "--bgm-mood", cfg["bgmMood"], "--duck-bgm",
    )
    cmd += ["--vo-file", str(vo)] if vo else ["--voice", cfg["voice"], "--rate", str(cfg["rate"])]
    run(cmd)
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
        raise NeedsPlan(
            "Author the story visuals now: replace the draft scene data in src/data/plan.json "
            "(keep startFrame/durationInFrames contiguous) and src/data/cover.json, then run again. "
            "Captions live in src/data/captions.json (never paste them into the plan)."
        )
    if not p.cover_file.exists():
        raise StageError(f"missing {p.cover_file}: write the cover props JSON")
    return fingerprint(p.plan_file, p.cover_file)


def stage_validate(p: Project, args) -> str:
    fp = fingerprint(p.plan_file, p.cover_file, p.captions_file, p.storyboard_file, SCRIPTS / "validate_plan.py")
    if p.state.get("draftHash") and file_hash(p.plan_file) == p.state["draftHash"]:
        if not args.accept_draft:
            raise NeedsPlan(
                "src/data/plan.json is still the untouched draft. Author the scenes, "
                "or pass --accept-draft to render the draft as-is."
            )
        p.state["draftHash"] = None
        print("  draft accepted as-is")
    if skip(p, "validate", fp):
        return fp
    storyboard = read_json(p.storyboard_file)
    run(py(
        "validate_plan.py", p.plan_file, "--engine", p.state["engine"], "--captions", p.captions_file,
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


def stage_render(p: Project, _args) -> str:
    fp = fingerprint(
        p.plan_file, p.cover_file, p.captions_file, p.src / "Root.tsx", p.src / ENGINES[p.state["engine"]]["dir"],
        p.audio / "narration.wav", p.audio / "ambient-pad.wav",
    )
    if skip(p, "render", fp, outputs=[p.out / "video.mp4", p.out / "cover.png"]):
        return fp
    gl = remotion_gl(p.state["engine"])
    npx = shutil.which("npx")
    if not npx:
        raise StageError("npx not found on PATH (install Node.js 18+)")
    run([npx, "remotion", "render", "src/index.ts", "Story", "out/video.mp4", *gl], cwd=p.rp)
    run([npx, "remotion", "still", "src/index.ts", "Cover", "out/cover.png", *gl], cwd=p.rp)
    if p.state["aspect"] == "16:9":
        run([npx, "remotion", "still", "src/index.ts", "Thumbnail", "out/thumbnail.png", *gl], cwd=p.rp)
    return fp


def stage_qa(p: Project, _args) -> str:
    video = p.out / "video.mp4"
    fp = fingerprint(video)
    if skip(p, "qa", fp):
        return fp
    try:
        run(py("verify_render.py", video, "--contact-sheet", p.out / "qa-contact-sheet.png", "--out-json", p.out / "qa.json"))
    except StageError:
        raise StageError(f"render QA found issues: see {p.out / 'qa.json'} and {p.out / 'qa-contact-sheet.png'}")
    print(f"  Inspect once: {p.out / 'qa-contact-sheet.png'}")
    return fp


def publish_kit(p: Project, plan: dict, storyboard: dict, has_chapters: bool) -> str:
    total = float(storyboard["totalDurationSec"])
    lines = [
        f"# {plan['openingTitle']}",
        "",
        f"- Format: {p.state['aspect']} · {total // 60:.0f}:{total % 60:04.1f} · {FPS} fps",
        f"- Engine: {p.state['engine']}",
        f"- Files: `{p.slug}.mp4`, `cover.png`" + (", `thumbnail.png`" if p.state["aspect"] == "16:9" else "") + ", `subtitles.srt`",
    ]
    credits = sorted({
        sc["data"]["sourceCredit"] for sc in plan.get("scenes", [])
        if isinstance(sc.get("data"), dict) and sc["data"].get("sourceCredit")
    })
    if credits:
        lines += ["", "## Source credits", ""] + [f"- {c}" for c in credits]
    if has_chapters:
        chapters = (p.ready / "chapters.txt").read_text(encoding="utf-8").strip()
        lines += ["", "## Chapters", "", chapters]
    lines += [
        "",
        "## Titles",
        "",
        "## Description",
        "",
        "## Pinned comment",
        "",
        "## Hashtags",
        "",
    ]
    return "\n".join(lines)


def stage_deliver(p: Project, _args) -> str:
    fp = fingerprint(p.out / "video.mp4", p.out / "cover.png", p.plan_file)
    if skip(p, "deliver", fp):
        return fp
    p.ready.mkdir(parents=True, exist_ok=True)
    shutil.copy2(p.out / "video.mp4", p.ready / f"{p.slug}.mp4")
    shutil.copy2(p.out / "cover.png", p.ready / "cover.png")
    if (p.out / "thumbnail.png").exists():
        shutil.copy2(p.out / "thumbnail.png", p.ready / "thumbnail.png")
    if (p.audio / "subtitles.srt").exists():
        shutil.copy2(p.audio / "subtitles.srt", p.ready / "subtitles.srt")
    plan = read_json(p.plan_file)
    has_chapters = any(sc.get("chapterTitle") for sc in plan.get("scenes", []))
    if has_chapters:
        run(py("export_chapters.py", "--scenes", p.plan_file, "--fps", FPS, "--out", p.ready / "chapters.txt"))
    kit = p.ready / "publish-kit.md"
    if not kit.exists():
        kit.write_text(publish_kit(p, plan, read_json(p.storyboard_file), has_chapters) + "\n", encoding="utf-8")
        print(f"  Publish kit facts written: {kit} (fill Titles/Description/Pinned comment/Hashtags)")
    print(f"  Ready to upload: {p.ready}")
    return fp


STAGE_FUNCS = {
    "setup": stage_setup,
    "audio": stage_audio,
    "plan": stage_plan,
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

def cmd_new(args) -> int:
    p = Project(Path(args.root), args.slug)
    if p.state_file.exists() and not args.force:
        print(f"ERROR: {p.state_file} already exists (use --force to reset its settings)", file=sys.stderr)
        return EXIT_FAIL
    engine = ENGINES[args.engine]
    if args.aspect not in engine["aspects"]:
        print(f"ERROR: {args.engine} supports aspect {', '.join(engine['aspects'])}", file=sys.stderr)
        return EXIT_FAIL
    if not args.script.is_file():
        print(f"ERROR: script not found: {args.script}", file=sys.stderr)
        return EXIT_FAIL
    if args.vo and not args.vo.is_file():
        print(f"ERROR: VO file not found: {args.vo}", file=sys.stderr)
        return EXIT_FAIL

    p.dir.mkdir(parents=True, exist_ok=True)
    p.raw.mkdir(exist_ok=True)
    shutil.copy2(args.script, p.dir / "script.txt")
    vo_rel = None
    if args.vo:
        vo_rel = f"raw-archive/vo{args.vo.suffix.lower()}"
        shutil.copy2(args.vo, p.dir / vo_rel)

    p.state = {
        "version": 1,
        "slug": args.slug,
        "title": args.title or args.slug.replace("-", " ").title(),
        "engine": args.engine,
        "aspect": args.aspect,
        "voice": args.voice,
        "rate": args.rate,
        "bgmMood": args.bgm_mood or DEFAULT_MOOD[args.engine],
        "vo": vo_rel,
        "createdAt": now_iso(),
        "stages": {},
    }
    p.save()
    print(f"Created {p.dir}")
    root_flag = f" --root {args.root}" if args.root != "prism-clips" else ""
    print(f"Next: python {Path(__file__).name}{root_flag} run {args.slug}")
    return EXIT_OK


def cmd_run(args) -> int:
    p = Project(Path(args.root), args.slug)
    try:
        p.load()
    except StageError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return EXIT_FAIL

    start = STAGES.index(args.from_stage) if args.from_stage else 0
    end = STAGES.index(args.until) if args.until else len(STAGES) - 1
    p.state["_forced"] = list(STAGES[start:]) if args.from_stage else []
    p.state.setdefault("stages", {})

    for stage in STAGES[: end + 1]:
        if STAGES.index(stage) < start and p.state["stages"].get(stage, {}).get("status") == "done":
            continue
        print(f"\n== {stage}")
        try:
            fp = STAGE_FUNCS[stage](p, args)
        except NeedsPlan as exc:
            p.state["stages"][stage] = {"status": "needs-plan", "at": now_iso()}
            p.state.pop("_forced", None)
            p.save()
            print(f"\nPLAN NEEDED: {exc}")
            return EXIT_NEEDS_PLAN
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
    print(f"\nDONE: {p.slug} ({STAGES[end]})")
    return EXIT_OK


def cmd_status(args) -> int:
    p = Project(Path(args.root), args.slug)
    try:
        p.load()
    except StageError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return EXIT_FAIL
    s = p.state
    print(f"{s['slug']}: {s['engine']} {s['aspect']} · \"{s['title']}\"")
    for stage in STAGES:
        rec = s.get("stages", {}).get(stage, {})
        line = f"  {stage:<9} {rec.get('status', 'pending'):<11} {rec.get('at', '')}"
        if rec.get("error"):
            line += f"  {rec['error']}"
        print(line)
    return EXIT_OK


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Prism Cut orchestrator: script/VO -> Casefile or Diorama video, cover, SRT, chapters & publish kit (resumable stages)."
    )
    parser.add_argument("--root", default="prism-clips", help="Folder holding all video projects (default: ./prism-clips).")
    sub = parser.add_subparsers(dest="command", required=True)

    new = sub.add_parser("new", help="Create prism-clips/<slug>/ from a script (and optional recorded VO).")
    new.add_argument("slug", help="Project folder name, e.g. jejak-tugu")
    new.add_argument("--engine", choices=tuple(ENGINES), required=True)
    new.add_argument("--script", type=Path, required=True, help="Plain or [tag]-ged script .txt")
    new.add_argument("--vo", type=Path, help="Your recorded voiceover (.wav/.mp3); skips Edge TTS")
    new.add_argument("--title", help="Opening title and cover headline (default: from slug)")
    new.add_argument("--aspect", choices=tuple(ASPECTS), default="9:16", help="9:16 Shorts (default) or 16:9 YouTube Long (casefile)")
    new.add_argument("--voice", default="id-ID-ArdiNeural", help="Edge TTS voice (default: id-ID-ArdiNeural)")
    new.add_argument("--rate", type=int, default=-6, help="Edge TTS rate delta in percent (default: -6)")
    new.add_argument("--bgm-mood", choices=BGM_MOODS, help="BGM mood (default: tense-pulse for casefile, warm-piano for diorama)")
    new.add_argument("--force", action="store_true", help="Overwrite an existing prism.json")
    new.set_defaults(func=cmd_new)

    run_p = sub.add_parser("run", help="Run (or resume) the pipeline.")
    run_p.add_argument("slug")
    run_p.add_argument("--from", dest="from_stage", choices=STAGES, help="Force rerun from this stage onward")
    run_p.add_argument("--until", choices=STAGES, help="Stop after this stage")
    run_p.add_argument("--accept-draft", action="store_true", help="Render the auto-drafted plan without authoring it")
    run_p.set_defaults(func=cmd_run)

    status = sub.add_parser("status", help="Show stage status.")
    status.add_argument("slug")
    status.set_defaults(func=cmd_status)

    args = parser.parse_args()
    sys.stdout.reconfigure(line_buffering=True)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
