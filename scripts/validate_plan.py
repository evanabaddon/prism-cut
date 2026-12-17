#!/usr/bin/env python3
"""
Validate a Prism Casefile, Prism Diorama or Prism Clip plan (JSON) BEFORE rendering,
so broken plans fail in 0.1s with exact JSON paths instead of mid-render.

Checks (mirrors templates/prism-{casefile,diorama,clip}/types.ts):
  - required fields, field types, unknown fields (typos), enum values per scene kind
  - evidence-board links / radar-map routes point at existing card/pin ids
  - timeline: scenes start at frame 0, no gaps, no overlaps, cover the narration
  - captions: text present, 0 <= startMs <= endMs, chronological order
  - optional: every referenced public/ asset (audio, images, B-roll, SFX) exists
  - clip: callouts sit on matched --timeline cues or inside the edited timeline

Usage:
    python scripts/validate_plan.py src/data/plan.json
    python scripts/validate_plan.py src/data/plan.json --public-dir public
    python scripts/validate_plan.py plan.json --engine casefile --duration 74.2 --captions src/data/vo-captions.json
    python scripts/validate_plan.py src/data/plan.json --engine clip --timeline src/data/timeline-synced.json --public-dir public
"""

import argparse
import json
import math
import sys
import wave
from pathlib import Path

STR = "string"
NUM = "number"
BOOL = "boolean"
STR_LIST = "string[]"
PAIR_LIST = "[string, string][]"
NULLABLE_STR = "string | null"

EVIDENCE_ICONS = ("fingerprint", "document", "person", "building", "signal", "location", "clock", "vault")
CASEFILE_STYLES = ("noir-crime", "keraton-manuscript", "cold-archive", "sepia-folklore")
CASEFILE_SFX = ("none", "boom", "shutter", "typewriter", "whoosh")
SFX_FILES = {
    "boom": "sfx/boom.wav",
    "shutter": "sfx/shutter.wav",
    "typewriter": "sfx/typewriter.wav",
    "whoosh": "sfx/whoosh.wav",
}

STAGES = (
    "rainy-window", "warm-cafe", "glass-office", "quiet-balcony", "dawn-horizon",
    "starting-track", "suburban-street", "night-station", "river-bridge", "rooftop-stars",
)
LIGHTING = ("midnight-rain", "amber-cafe", "storm-indigo", "golden-dawn", "studio-paper", "twilight-rose", "moonlit-teal")
CAMERAS = (
    "wide-diorama", "medium-hero", "two-shot", "over-shoulder",
    "slow-orbit-rise", "closeup-emotion", "dolly-push-in", "crane-reveal",
)
POSES = ("quiet-stand", "seated-slump", "laugh-chat", "look-window", "reach-warmth", "listen-close")
MOODS = ("calm", "masked-smile", "weary", "hopeful")
HAIR = ("parted", "bob", "wavy", "short-crop", "ponytail")
OUTFITS = ("trench-coat", "hoodie", "cardigan", "blazer", "sweater")
ACCESSORIES = ("none", "scarf", "glasses", "backpack")
WEATHER = ("none", "rain", "dust", "embers")
ROLES = ("hero", "companion", "crowd")
CLIP_THEMES = (
    "citrus-pulse", "emerald-bounce", "cobalt-spark", "crimson-noir", "noir-dossier", "violet-neon", "monochrome-clean",
)
CLIP_LAYOUTS = ("clean-modern", "pop-kinetic", "editorial-frame")
CLIP_SFX = ("pop", "ding", "bloop", "none")

# Field spec: name -> (type, required). A tuple type = enum; a dict type = nested object spec;
# ("list", spec) = list of nested objects.
EVIDENCE_CARD = {
    "id": (STR, True), "label": (STR, True), "caption": (STR, False), "tag": (STR, False),
    "icon": (EVIDENCE_ICONS, False), "imageSrc": (STR, False), "x": (NUM, True), "y": (NUM, True),
    "rotate": (NUM, False), "highlight": (BOOL, False),
}
REDACTED_LINE = {
    "before": (STR, False), "focus": (STR, True), "after": (STR, False),
    "mode": (("unredact", "highlight"), False),
}
RADAR_PIN = {
    "id": (STR, True), "label": (STR, True), "coords": (STR, False),
    "x": (NUM, True), "y": (NUM, True), "primary": (BOOL, False),
}
TIMELINE_ENTRY = {"time": (STR, True), "title": (STR, True), "detail": (STR, True), "critical": (BOOL, False)}
COLLAGE_PHOTO = {"imageSrc": (STR, True), "label": (STR, True), "tag": (STR, False)}
SPLIT_PANEL = {
    "badge": (STR, True), "title": (STR, True), "detail": (STR, True), "imageSrc": (STR, False),
    "icon": (EVIDENCE_ICONS, False), "emphasize": (BOOL, False),
}

CASEFILE_KINDS = {
    "evidence-board": {
        "heading": (STR, False), "cards": (("list", EVIDENCE_CARD), True), "links": (PAIR_LIST, True),
    },
    "redacted-doc": {
        "docRef": (STR, True), "dateLabel": (STR, False), "subject": (STR, True),
        "lines": (("list", REDACTED_LINE), True), "stamp": (STR, False),
    },
    "radar-map": {
        "regionLabel": (STR, True), "coordsReadout": (STR, False), "distanceNote": (STR, False),
        "pins": (("list", RADAR_PIN), True), "routes": (PAIR_LIST, False),
    },
    "timeline-log": {"heading": (STR, True), "entries": (("list", TIMELINE_ENTRY), True)},
    "photo-dossier": {
        "imageSrc": (STR, True), "archiveLabel": (STR, False), "headline": (STR, True),
        "note": (STR, False), "stamp": (STR, False),
    },
    "fullbleed-cinema": {
        "imageSrc": (STR, True), "eyebrow": (STR, False), "headline": (STR, True), "subline": (STR, False),
        "motion": (("zoom-in", "zoom-out", "pan-left", "pan-right"), False),
    },
    "photo-collage": {"heading": (STR, False), "photos": (("list", COLLAGE_PHOTO), True)},
    "split-compare": {"top": (SPLIT_PANEL, True), "bottom": (SPLIT_PANEL, True), "dividerLabel": (STR, False)},
    "quote-manuscript": {
        "eyebrow": (STR, False), "quote": (STR, True), "attribution": (STR, False), "backdropImageSrc": (STR, False),
    },
    "chapter-title": {
        "chapterLabel": (STR, True), "title": (STR, True), "subtitle": (STR, False), "backdropImageSrc": (STR, False),
    },
    "video-broll": {
        "videoSrc": (STR, True), "trimBeforeFrames": (NUM, False), "playbackRate": (NUM, False),
        "eyebrow": (STR, False), "headline": (STR, False), "sourceCredit": (STR, False),
        "framing": (("fullbleed", "framed-archive"), False),
    },
}

# OPEN: extra keys allowed (Whisper/edge-tts captions also carry timestampMs, confidence).
OPEN = "__open__"
# Required lists that may legitimately be empty (an empty diorama stage, a plan with captions in a separate file).
ALLOW_EMPTY_LISTS = {"captions", "characters", "links", "scenes"}
WORD = {"text": (STR, True), "startMs": (NUM, True), "endMs": (NUM, True), OPEN: (None, False)}

CASEFILE_SCENE = {
    "beatTag": (STR, True), "chapterTitle": (STR, False), "startFrame": (NUM, True),
    "durationInFrames": (NUM, True), "sfx": (CASEFILE_SFX, False), "data": ("casefile-data", True),
}
CASEFILE_PLAN = {
    "openingTitle": (STR, True), "visualStyle": (CASEFILE_STYLES, False), "caseDateline": (STR, False),
    "narrationFile": (STR, True), "ambientBgmFile": (NULLABLE_STR, False), "bgmVolume": (NUM, False),
    "brandHandle": (STR, False),
    "accentColor": (STR, False), "secondaryColor": (STR, False), "highlightKeywords": (STR_LIST, False),
    "enableSfx": (BOOL, False), "scenes": (("list", CASEFILE_SCENE), True), "captions": (("list", WORD), True),
}

DIORAMA_CHARACTER = {
    "id": (STR, True), "role": (ROLES, True), "x": (NUM, True), "y": (NUM, False), "z": (NUM, True),
    "facingY": (NUM, False), "coatColor": (STR, True), "scarfColor": (STR, False), "hairColor": (STR, False),
    "hairStyle": (HAIR, False), "outfit": (OUTFITS, False), "accessory": (ACCESSORIES, False),
    "pose": (POSES, True), "mood": (MOODS, True), "scale": (NUM, False),
}
DIORAMA_SCENE = {
    "beatTag": (STR, True), "startFrame": (NUM, True), "durationInFrames": (NUM, True),
    "stage": (STAGES, True), "lighting": (LIGHTING, True), "camera": (CAMERAS, True),
    "weather": (WEATHER, False), "cinematicDof": (BOOL, False),
    "characters": (("list", DIORAMA_CHARACTER), True),
}
CLIP_CALLOUT = {
    "cueId": (STR, False), "startFrame": (NUM, False), "durationInFrames": (NUM, False),
    "eyebrow": (STR, False), "headline": (STR, True), "sfx": (CLIP_SFX, False),
}
CLIP_TEASER = {"startMs": (NUM, True), "endMs": (NUM, True)}
CLIP_PLAN = {
    "videoFile": (STR, True), "themePreset": (CLIP_THEMES, True), "layoutTemplate": (CLIP_LAYOUTS, True),
    "customPrimaryColor": (STR, False), "customSecondaryColor": (STR, False),
    "hookTitle": (STR, False), "hookDurationSec": (NUM, False), "callouts": (("list", CLIP_CALLOUT), False),
    "punchZoomIntensity": (NUM, False), "showProgressBar": (BOOL, False), "wordsPerPage": (NUM, False),
    "channelHandle": (STR, False), "sourceCreditText": (STR, False), "ctaText": (STR, False),
    "bgmFile": (NULLABLE_STR, False), "bgmVolume": (NUM, False), "enableSfx": (BOOL, False),
    "teaser": (CLIP_TEASER, False), "captionFixes": ({OPEN: (None, False)}, False),
}
CLIP_RANGES = {
    "hookDurationSec": (0.5, 6.0), "punchZoomIntensity": (0.0, 0.15), "wordsPerPage": (1, 6), "bgmVolume": (0.0, 2.0),
}

DIORAMA_PLAN = {
    "openingTitle": (STR, True), "narrationFile": (STR, True), "ambientBgmFile": (NULLABLE_STR, False),
    "bgmVolume": (NUM, False),
    "brandHandle": (STR, False), "accentColor": (STR, False), "highlightKeywords": (STR_LIST, False),
    "autoSplitLongBeats": (BOOL, False), "cinematicDof": (BOOL, False),
    "scenes": (("list", DIORAMA_SCENE), True), "captions": (("list", WORD), True),
}


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, path: str, msg: str) -> None:
        self.errors.append(f"{path}: {msg}")

    def warn(self, path: str, msg: str) -> None:
        self.warnings.append(f"{path}: {msg}")


def is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def type_name(value: object) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, (int, float)):
        return "number"
    if isinstance(value, str):
        return "string"
    if isinstance(value, list):
        return "array"
    return "object"


def check_value(value: object, kind: object, path: str, rep: Report) -> None:
    if isinstance(kind, tuple) and kind and kind[0] == "list":
        if not isinstance(value, list):
            rep.error(path, f"expected array, got {type_name(value)}")
            return
        for idx, item in enumerate(value):
            check_object(item, kind[1], f"{path}[{idx}]", rep)
    elif isinstance(kind, tuple):
        if value not in kind:
            rep.error(path, f"invalid value {json.dumps(value)}; expected one of: {', '.join(kind)}")
    elif isinstance(kind, dict):
        check_object(value, kind, path, rep)
    elif kind == STR:
        if not isinstance(value, str):
            rep.error(path, f"expected string, got {type_name(value)}")
        elif not value.strip():
            rep.error(path, "must not be empty")
    elif kind == NULLABLE_STR:
        if value is not None and not isinstance(value, str):
            rep.error(path, f"expected string or null, got {type_name(value)}")
    elif kind == NUM:
        if not is_number(value):
            rep.error(path, f"expected finite number, got {json.dumps(value)}")
    elif kind == BOOL:
        if not isinstance(value, bool):
            rep.error(path, f"expected boolean, got {type_name(value)}")
    elif kind == STR_LIST:
        if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
            rep.error(path, "expected array of strings")
    elif kind == PAIR_LIST:
        if not isinstance(value, list) or not all(
            isinstance(p, list) and len(p) == 2 and all(isinstance(v, str) for v in p) for p in value
        ):
            rep.error(path, 'expected array of ["idA", "idB"] pairs')
    elif kind == "casefile-data":
        check_casefile_data(value, path, rep)
    else:
        raise ValueError(f"Unknown spec type: {kind!r}")


def check_object(obj: object, spec: dict, path: str, rep: Report) -> bool:
    if not isinstance(obj, dict):
        rep.error(path, f"expected object, got {type_name(obj)}")
        return False
    open_spec = OPEN in spec
    for name, (kind, required) in spec.items():
        if name == OPEN:
            continue
        if name not in obj:
            if required:
                rep.error(f"{path}.{name}", "missing required field")
            continue
        check_value(obj[name], kind, f"{path}.{name}", rep)
        if required and obj[name] == [] and name not in ALLOW_EMPTY_LISTS:
            rep.error(f"{path}.{name}", "must not be empty (engines never invent placeholder content)")
    if open_spec:
        return True
    for name in obj:
        if name not in spec:
            rep.error(f"{path}.{name}", f"unknown field (allowed: {', '.join(spec)})")
    return True


def check_id_refs(items: object, pairs: object, path: str, pair_field: str, rep: Report) -> None:
    if not isinstance(items, list):
        return
    ids = [it.get("id") for it in items if isinstance(it, dict)]
    seen: set = set()
    for idx, item_id in enumerate(ids):
        if item_id in seen:
            rep.error(f"{path}[{idx}].id", f"duplicate id {json.dumps(item_id)}")
        seen.add(item_id)
    if not isinstance(pairs, list):
        return
    for idx, pair in enumerate(pairs):
        if not isinstance(pair, list):
            continue
        for ref in pair:
            if isinstance(ref, str) and ref not in seen:
                rep.error(f"{path.rsplit('.', 1)[0]}.{pair_field}[{idx}]", f"references unknown id {json.dumps(ref)}")


def check_casefile_data(data: object, path: str, rep: Report) -> None:
    if not isinstance(data, dict):
        rep.error(path, f"expected object, got {type_name(data)}")
        return
    kind = data.get("kind")
    if kind not in CASEFILE_KINDS:
        rep.error(f"{path}.kind", f"invalid scene kind {json.dumps(kind)}; expected one of: {', '.join(CASEFILE_KINDS)}")
        return
    spec = {"kind": ((kind,), True), **CASEFILE_KINDS[kind]}
    check_object(data, spec, path, rep)
    if kind == "evidence-board":
        check_id_refs(data.get("cards"), data.get("links"), f"{path}.cards", "links", rep)
    elif kind == "radar-map":
        check_id_refs(data.get("pins"), data.get("routes"), f"{path}.pins", "routes", rep)


def check_timeline(scenes: object, total_frames: int | None, rep: Report) -> None:
    if not isinstance(scenes, list):
        return
    if not scenes:
        rep.error("scenes", "plan has no scenes")
        return
    timed = []
    for idx, sc in enumerate(scenes):
        if not isinstance(sc, dict):
            continue
        start, dur = sc.get("startFrame"), sc.get("durationInFrames")
        if not (is_number(start) and is_number(dur)):
            continue
        path = f"scenes[{idx}]"
        if start != int(start) or dur != int(dur):
            rep.error(path, f"frames must be whole numbers (startFrame={start}, durationInFrames={dur})")
        if start < 0:
            rep.error(f"{path}.startFrame", f"must be >= 0, got {start}")
        if dur <= 0:
            rep.error(f"{path}.durationInFrames", f"must be > 0, got {dur}")
        timed.append((int(start), int(dur), idx, sc.get("beatTag", "?")))

    timed.sort()
    cursor = 0
    prev_label = "video start"
    for start, dur, idx, tag in timed:
        label = f"scenes[{idx}] ({tag})"
        if start > cursor:
            rep.error(label, f"gap of {start - cursor} frame(s) after {prev_label}: frames {cursor}-{start - 1} have no scene")
        elif start < cursor:
            rep.error(label, f"overlaps {prev_label} by {cursor - start} frame(s) (starts at {start}, previous ends at {cursor})")
        cursor = max(cursor, start + dur)
        prev_label = label

    if total_frames is None:
        return
    if cursor < total_frames:
        rep.error("scenes", f"scenes end at frame {cursor} but narration runs to frame {total_frames}: {total_frames - cursor} uncovered frame(s) at the tail")
    elif cursor > total_frames:
        rep.warn("scenes", f"scenes end at frame {cursor}, {cursor - total_frames} frame(s) after the narration ends ({total_frames})")


def check_captions(captions: object, duration_s: float | None, rep: Report) -> None:
    if not isinstance(captions, list):
        return
    if not captions:
        rep.warn("captions", "no captions: subtitles will be empty")
        return
    prev_start = -1.0
    for idx, word in enumerate(captions):
        if not isinstance(word, dict):
            continue
        start, end = word.get("startMs"), word.get("endMs")
        if not (is_number(start) and is_number(end)):
            continue
        path = f"captions[{idx}]"
        if start < 0:
            rep.error(f"{path}.startMs", f"must be >= 0, got {start}")
        if end < start:
            rep.error(path, f"endMs ({end}) is before startMs ({start})")
        if start < prev_start:
            rep.error(path, f"out of order: startMs {start} < previous word's {prev_start}")
        prev_start = start
        if duration_s is not None and end > duration_s * 1000 + 500:
            rep.error(path, f"endMs {end} is past the narration end ({duration_s * 1000:.0f} ms)")


def collect_assets(plan: dict, engine: str) -> list[tuple[str, str]]:
    assets: list[tuple[str, str]] = []

    def add(path: str, value: object) -> None:
        if isinstance(value, str) and value.strip():
            assets.append((path, value))

    if engine == "clip":
        add("videoFile", plan.get("videoFile"))
        add("bgmFile", plan.get("bgmFile"))
        if plan.get("enableSfx", True) is True:
            if isinstance(plan.get("hookTitle"), str) and plan["hookTitle"].strip():
                add("hookTitle (sfx)", "sfx/whoosh.wav")
            for i, c in enumerate(plan.get("callouts") or []):
                sfx = c.get("sfx", "pop") if isinstance(c, dict) else "none"
                if sfx in CLIP_SFX and sfx != "none":
                    add(f"callouts[{i}].sfx", f"sfx/{sfx}.wav")
        return assets

    add("narrationFile", plan.get("narrationFile"))
    add("ambientBgmFile", plan.get("ambientBgmFile"))
    scenes = plan.get("scenes") if isinstance(plan.get("scenes"), list) else []
    if engine == "diorama":
        return assets

    sfx_enabled = plan.get("enableSfx") is True
    for idx, sc in enumerate(scenes):
        if not isinstance(sc, dict):
            continue
        base = f"scenes[{idx}]"
        if sfx_enabled and sc.get("sfx") in SFX_FILES:
            add(f"{base}.sfx", SFX_FILES[sc["sfx"]])
        data = sc.get("data")
        if not isinstance(data, dict):
            continue
        for key in ("imageSrc", "backdropImageSrc", "videoSrc"):
            add(f"{base}.data.{key}", data.get(key))
        for list_key in ("cards", "photos"):
            items = data.get(list_key)
            if isinstance(items, list):
                for j, item in enumerate(items):
                    if isinstance(item, dict):
                        add(f"{base}.data.{list_key}[{j}].imageSrc", item.get("imageSrc"))
        for panel in ("top", "bottom"):
            if isinstance(data.get(panel), dict):
                add(f"{base}.data.{panel}.imageSrc", data[panel].get("imageSrc"))
    return assets


def check_assets(plan: dict, engine: str, public_dir: Path, rep: Report) -> None:
    root = public_dir.resolve()
    for path, rel in collect_assets(plan, engine):
        if rel.startswith(("http://", "https://")):
            rep.error(path, f"remote URL {rel!r}: staticFile() needs a file inside public/")
            continue
        target = (root / rel.lstrip("/")).resolve()
        if root != target and root not in target.parents:
            rep.error(path, f"{rel!r} escapes the public directory")
        elif not target.is_file():
            rep.error(path, f"file not found: {target}")


def wav_duration(path: Path) -> float | None:
    try:
        with wave.open(str(path), "rb") as wf:
            return wf.getnframes() / float(wf.getframerate())
    except (wave.Error, OSError, EOFError, ZeroDivisionError):
        return None


def check_clip(plan: dict, timeline: dict | None, rep: Report) -> None:
    for name, (lo, hi) in CLIP_RANGES.items():
        value = plan.get(name)
        if is_number(value) and not lo <= value <= hi:
            rep.error(f"plan.{name}", f"{value} is outside {lo:g}-{hi:g}")
    teaser = plan.get("teaser")
    if teaser is not None:
        if not isinstance(teaser, dict) or not (is_number(teaser.get("startMs")) and is_number(teaser.get("endMs"))):
            rep.error("plan.teaser", "needs startMs and endMs (source ms of the working video); remove it for no teaser")
        elif not 1000 <= teaser["endMs"] - teaser["startMs"] <= 5000 or teaser["startMs"] < 0:
            rep.error("plan.teaser", f"is {(teaser['endMs'] - teaser['startMs']) / 1000:.1f}s; keep it 1-5s")
        elif timeline is not None and not any(s.get("teaser") for s in timeline.get("segments", [])):
            rep.error("plan.teaser", "is not in the timeline: re-sync it (prism.py run does this at the plan stage)")
    fixes = plan.get("captionFixes")
    for heard, said in (fixes.items() if isinstance(fixes, dict) else []):
        if not heard.strip() or len(heard.split()) > 4:
            rep.error("plan.captionFixes", f"key {json.dumps(heard)} must be 1-4 words as the captions spell them")
        if not isinstance(said, str) or not said.strip():
            rep.error(f"plan.captionFixes.{heard}", "must be the corrected spelling (a non-empty string)")
    total = timeline.get("totalDurationInFrames") if timeline else None
    cues = {c.get("id"): c for c in (timeline or {}).get("visualCues", []) if isinstance(c, dict)}
    spans: list[tuple[int, int, str]] = []
    callouts = plan.get("callouts") if isinstance(plan.get("callouts"), list) else []
    for i, c in enumerate(callouts):
        if not isinstance(c, dict):
            continue
        path = f"plan.callouts[{i}]"
        has_frames = is_number(c.get("startFrame")) and is_number(c.get("durationInFrames"))
        if c.get("cueId") and ("startFrame" in c):
            rep.error(path, "give either cueId (anchored, preferred) or startFrame + durationInFrames, not both")
            continue
        if not c.get("cueId") and not has_frames:
            rep.error(path, "needs cueId or startFrame + durationInFrames")
            continue
        if c.get("cueId"):
            if timeline is None:
                rep.warn(path, f"cueId {c['cueId']!r} not checked: pass --timeline")
                continue
            cue = cues.get(c["cueId"])
            if cue is None:
                rep.error(f"{path}.cueId", f"no cue {c['cueId']!r} in the timeline (known: {', '.join(map(str, cues)) or 'none'})")
                continue
            if not cue.get("matched"):
                rep.error(f"{path}.cueId", f"cue {c['cueId']!r} was not found in the speech: {cue.get('warning', '')}")
                continue
            start = int(cue["startFrame"])
            end = start + int(c.get("durationInFrames") or cue["endFrame"] - cue["startFrame"])
        else:
            start, end = int(c["startFrame"]), int(c["startFrame"] + c["durationInFrames"])
            if c["durationInFrames"] <= 0:
                rep.error(f"{path}.durationInFrames", "must be > 0")
        if total is not None and (start < 0 or start >= total):
            rep.error(path, f"starts at frame {start}, outside the edited timeline (0-{total - 1})")
        spans.append((start, end, path))
    spans.sort()
    for (a_start, a_end, a_path), (b_start, _b_end, b_path) in zip(spans, spans[1:]):
        if b_start < a_end:
            rep.warn(b_path, f"overlaps {a_path} (frames {b_start}-{a_end}); one card at a time reads cleaner")


def detect_engine(plan: dict) -> str | None:
    if "videoFile" in plan:
        return "clip"
    scenes = plan.get("scenes")
    if isinstance(scenes, list):
        for sc in scenes:
            if isinstance(sc, dict):
                if "data" in sc:
                    return "casefile"
                if "stage" in sc or "camera" in sc:
                    return "diorama"
    return None


def load_json(path: Path, label: str) -> object:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"ERROR: {label} not found: {path}")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"ERROR: {label} {path} is not valid JSON (line {exc.lineno}, column {exc.colno}): {exc.msg}")


def finish(plan_path: Path, engine: str, rep: Report, strict: bool) -> int:
    for msg in rep.errors:
        print(f"ERROR: {plan_path} {msg}", file=sys.stderr)
    for msg in rep.warnings:
        print(f"WARN: {plan_path} {msg}", file=sys.stderr)
    if rep.errors or (strict and rep.warnings):
        print(f"FAIL: {engine} plan has {len(rep.errors)} error(s), {len(rep.warnings)} warning(s).", file=sys.stderr)
        return 1
    print(f"OK: {engine} plan valid.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate a Prism Casefile / Prism Diorama scene plan JSON (schema, timeline, captions, public/ assets) before rendering."
    )
    parser.add_argument("plan", type=Path, help="Plan JSON (props for <PrismCasefileStory /> or <PrismDioramaStory />).")
    parser.add_argument("--engine", choices=("casefile", "diorama", "clip"), help="Engine schema to apply (default: auto-detect).")
    parser.add_argument("--timeline", type=Path, help="clip: sync_timeline.py output (timeline-synced.json) for cue ids and length.")
    parser.add_argument("--fps", type=float, default=30.0, help="Composition FPS (default: 30).")
    parser.add_argument(
        "--duration",
        type=float,
        help="Narration length in seconds. Default: read from the narration .wav when --public-dir is given.",
    )
    parser.add_argument("--public-dir", type=Path, help="Remotion public/ directory: verify every referenced asset exists.")
    parser.add_argument(
        "--captions",
        type=Path,
        help="Caption JSON (CasefileWord[]/StoryWord[]) imported separately from the plan, e.g. src/data/vo-captions.json.",
    )
    parser.add_argument("--strict", action="store_true", help="Treat warnings as errors.")
    args = parser.parse_args()

    if args.fps <= 0:
        parser.error("--fps must be > 0")
    if args.duration is not None and args.duration <= 0:
        parser.error("--duration must be > 0")

    plan = load_json(args.plan, "plan")
    if not isinstance(plan, dict):
        print(f"ERROR: plan {args.plan} must be a JSON object, got {type_name(plan)}", file=sys.stderr)
        return 1
    if args.captions:
        plan = {**plan, "captions": load_json(args.captions, "captions")}

    engine = args.engine or detect_engine(plan)
    if engine is None:
        print("ERROR: cannot detect engine (no videoFile, no scene with 'data' or 'stage'); pass --engine", file=sys.stderr)
        return 1
    detected = detect_engine(plan)
    rep = Report()
    if args.engine and detected and detected != args.engine:
        rep.error("scenes", f"--engine {args.engine} given but scenes look like a {detected} plan")

    if engine == "clip":
        timeline = load_json(args.timeline, "timeline") if args.timeline else None
        if timeline is not None and not isinstance(timeline, dict):
            rep.error("--timeline", "expected the sync_timeline.py JSON object")
            timeline = None
        check_object(plan, CLIP_PLAN, "plan", rep)
        check_clip(plan, timeline, rep)
        if args.public_dir:
            if not args.public_dir.is_dir():
                rep.error("--public-dir", f"directory not found: {args.public_dir}")
            else:
                check_assets(plan, engine, args.public_dir, rep)
        return finish(args.plan, engine, rep, args.strict)

    check_object(plan, CASEFILE_PLAN if engine == "casefile" else DIORAMA_PLAN, "plan", rep)

    duration_s = args.duration
    if duration_s is None and args.public_dir and isinstance(plan.get("narrationFile"), str):
        narration = args.public_dir / plan["narrationFile"]
        if narration.suffix.lower() == ".wav" and narration.is_file():
            duration_s = wav_duration(narration)
    total_frames = math.ceil(duration_s * args.fps) if duration_s else None

    check_timeline(plan.get("scenes"), total_frames, rep)
    check_captions(plan.get("captions"), duration_s, rep)
    bgm_volume = plan.get("bgmVolume")
    if is_number(bgm_volume) and not 0 <= bgm_volume <= 2:
        rep.error("plan.bgmVolume", f"{bgm_volume} is outside 0-2 (beds are pre-leveled: keep 1)")
    if args.public_dir:
        if not args.public_dir.is_dir():
            rep.error("--public-dir", f"directory not found: {args.public_dir}")
        else:
            check_assets(plan, engine, args.public_dir, rep)

    for msg in rep.errors:
        print(f"ERROR: {args.plan} {msg}", file=sys.stderr)
    for msg in rep.warnings:
        print(f"WARN: {args.plan} {msg}", file=sys.stderr)

    failed = bool(rep.errors) or (args.strict and bool(rep.warnings))
    if failed:
        print(f"FAIL: {engine} plan has {len(rep.errors)} error(s), {len(rep.warnings)} warning(s).", file=sys.stderr)
        return 1

    scenes = plan.get("scenes") or []
    span = f", {total_frames} frames @ {args.fps:g}fps" if total_frames else ""
    print(f"OK: {engine} plan valid ({len(scenes)} scenes, {len(plan.get('captions') or [])} caption words{span}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
