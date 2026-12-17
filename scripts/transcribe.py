#!/usr/bin/env python3
"""
Local word-level transcription to Remotion Caption[] JSON (+ optional SRT),
so Workflow A/B never depend on another skill or a paid API.

Backends (first available wins with --backend auto):
  whisper-cpp  `whisper-cli` from whisper.cpp + a ggml model (--model-path or $WHISPER_CPP_MODEL; fetch one with
               fetch_whisper_model.py); runs on the GPU (Metal, CUDA, Vulkan) when built for it, else the CPU
  whisper      `whisper` CLI from openai-whisper (pipx install openai-whisper); downloads --model on first use

Turbo models (large-v3-turbo) skip whole sentences when given a prompt, so --prompt is ignored for them; the
caller respells names afterwards instead.

Output words: {"text", "startMs", "endMs", "timestampMs", "confidence"}; every word after the
first starts with a space (Remotion caption convention, same as generate_tts.py), ready for
process_captions.py, sync_timeline.py and score_highlights.py.

Usage:
    python scripts/transcribe.py public/raw-clean.mp4 --language id --out src/data/captions.json --srt out/subtitles.srt
    python scripts/transcribe.py episode.m4a --backend whisper --model small --prompt "Prism Cut, Remotion"
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

LANGUAGE_RE = re.compile(r"^[a-z]{2,3}$|^auto$")


def run(cmd: list[str]) -> None:
    proc = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout).strip().splitlines()[-5:]
        raise RuntimeError(f"{Path(str(cmd[0])).name} failed (exit {proc.returncode}): " + " | ".join(detail))


def to_wav16k(src: Path, dst: Path) -> None:
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg not found on PATH")
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", dst])


INSTALL_WHISPER_CPP = (
    "macOS: brew install whisper-cpp; Windows: whisper-bin zip from github.com/ggml-org/whisper.cpp/releases; "
    "Linux: build it with cmake from github.com/ggml-org/whisper.cpp"
)


def whisper_cpp_model(cli_value: str | None) -> Path | None:
    value = cli_value or os.environ.get("WHISPER_CPP_MODEL")
    return Path(value).expanduser() if value else None


def pick_backend(requested: str, model_path: Path | None) -> str:
    has_cpp = bool(shutil.which("whisper-cli")) and model_path is not None and model_path.is_file()
    has_py = bool(shutil.which("whisper"))
    if requested == "whisper-cpp":
        if not shutil.which("whisper-cli"):
            raise RuntimeError(f"whisper-cli not found ({INSTALL_WHISPER_CPP})")
        if model_path is None or not model_path.is_file():
            raise RuntimeError("whisper.cpp needs a ggml model: run fetch_whisper_model.py, pass --model-path or set WHISPER_CPP_MODEL")
        return requested
    if requested == "whisper":
        if not has_py:
            raise RuntimeError("whisper CLI not found (pipx install openai-whisper)")
        return requested
    if has_cpp:
        return "whisper-cpp"
    if has_py:
        return "whisper"
    raise RuntimeError(
        f"no local Whisper backend found: install whisper.cpp ({INSTALL_WHISPER_CPP}) plus a ggml model "
        "(fetch_whisper_model.py), or openai-whisper (pipx install openai-whisper)"
    )


def is_turbo(model: str) -> bool:
    return "turbo" in model.lower()


def parse_whisper_cpp(data: dict) -> list[dict]:
    """One word per segment (-ml 1 -sow); its confidence is the mean probability of its text tokens."""
    words = []
    for seg in data.get("transcription", []):
        text = seg.get("text", "").strip()
        offsets = seg.get("offsets", {})
        if not text or "from" not in offsets or "to" not in offsets:
            continue
        probs = [float(t["p"]) for t in seg.get("tokens", []) if "p" in t and not str(t.get("text", "")).startswith("[_")]
        words.append({
            "word": text, "start_ms": int(offsets["from"]), "end_ms": int(offsets["to"]),
            "p": sum(probs) / len(probs) if probs else None,
        })
    return words


def transcribe_whisper_cpp(wav: Path, tmp: Path, model_path: Path, language: str, prompt: str | None) -> list[dict]:
    out_base = tmp / "whisper-cpp"
    cmd = ["whisper-cli", "-m", model_path, "-f", wav, "-ojf", "-of", out_base, "-ml", "1", "-sow", "-np", "-l", language]
    if prompt:
        cmd += ["--prompt", prompt]
    run(cmd)
    return parse_whisper_cpp(json.loads(out_base.with_suffix(".json").read_text(encoding="utf-8")))


def transcribe_openai_whisper(wav: Path, tmp: Path, model: str, language: str, prompt: str | None) -> list[dict]:
    cmd = [
        "whisper", wav, "--model", model, "--output_dir", tmp, "--output_format", "json",
        "--word_timestamps", "True", "--verbose", "False", "--fp16", "False",
    ]
    if language != "auto":
        cmd += ["--language", language]
    if prompt:
        cmd += ["--initial_prompt", prompt]
    run(cmd)
    data = json.loads((tmp / f"{wav.stem}.json").read_text(encoding="utf-8"))
    words = []
    for seg in data.get("segments", []):
        for w in seg.get("words", []):
            text = str(w.get("word", "")).strip()
            if text:
                words.append({
                    "word": text,
                    "start_ms": int(round(float(w["start"]) * 1000)),
                    "end_ms": int(round(float(w["end"]) * 1000)),
                    "p": w.get("probability"),
                })
    return words


def to_captions(raw: list[dict]) -> list[dict]:
    captions: list[dict] = []
    last_end = 0
    for w in sorted(raw, key=lambda x: x["start_ms"]):
        start = max(w["start_ms"], last_end if captions else 0)
        end = max(start, w["end_ms"])
        captions.append({
            "text": (" " if captions else "") + w["word"],
            "startMs": start,
            "endMs": end,
            "timestampMs": (start + end) // 2,
            "confidence": round(float(w["p"]), 3) if w["p"] is not None else None,
        })
        last_end = end
    return captions


def srt_time(ms: int) -> str:
    return f"{ms // 3600000:02d}:{ms % 3600000 // 60000:02d}:{ms % 60000 // 1000:02d},{ms % 1000:03d}"


def write_srt(captions: list[dict], path: Path, words_per_cue: int) -> None:
    cues, current = [], []
    for word in captions:
        current.append(word)
        if len(current) >= words_per_cue or re.search(r"[.!?…]$", word["text"]):
            cues.append(current)
            current = []
    if current:
        cues.append(current)
    blocks = [
        f"{i}\n{srt_time(c[0]['startMs'])} --> {srt_time(c[-1]['endMs'])}\n{''.join(w['text'] for w in c).strip()}"
        for i, c in enumerate(cues, start=1)
    ]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n\n".join(blocks) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Local word-level transcription (whisper.cpp or openai-whisper) to Remotion Caption[] JSON and SRT."
    )
    parser.add_argument("input", type=Path, help="Audio or video file (anything FFmpeg can read)")
    parser.add_argument("--out", type=Path, help="Caption[] JSON output (default: <input>.captions.json)")
    parser.add_argument("--srt", type=Path, help="Optional SRT output")
    parser.add_argument("--words-per-cue", type=int, default=4, help="Words per SRT cue (default: 4)")
    parser.add_argument("--language", default="auto", help="Spoken language code, e.g. id, en, or auto (default)")
    parser.add_argument("--backend", choices=("auto", "whisper-cpp", "whisper"), default="auto")
    parser.add_argument("--model", default="small", help="openai-whisper model name (default: small)")
    parser.add_argument("--model-path", help="whisper.cpp ggml model file (or set WHISPER_CPP_MODEL)")
    parser.add_argument("--prompt", help="Initial prompt with names/jargon to spell correctly")
    args = parser.parse_args()

    if not args.input.is_file():
        print(f"ERROR: input not found: {args.input}", file=sys.stderr)
        return 1
    if not LANGUAGE_RE.match(args.language):
        parser.error("--language must be a 2-3 letter code (id, en, ...) or auto")
    if args.words_per_cue < 1:
        parser.error("--words-per-cue must be >= 1")
    out = args.out or args.input.with_suffix(".captions.json")

    try:
        model_path = whisper_cpp_model(args.model_path)
        backend = pick_backend(args.backend, model_path)
        model_name = model_path.name if backend == "whisper-cpp" else args.model
        print(f"Transcribing {args.input.name} with {backend} ({model_name}) ...")
        prompt = args.prompt
        if prompt and is_turbo(model_name):
            print("  prompt ignored: turbo models drop sentences when prompted")
            prompt = None
        with tempfile.TemporaryDirectory(prefix="prism-transcribe-") as tmp_name:
            tmp = Path(tmp_name)
            wav = tmp / "audio16k.wav"
            to_wav16k(args.input, wav)
            if backend == "whisper-cpp":
                raw = transcribe_whisper_cpp(wav, tmp, model_path, args.language, prompt)
            else:
                raw = transcribe_openai_whisper(wav, tmp, args.model, args.language, prompt)
    except (RuntimeError, OSError, json.JSONDecodeError, KeyError, ValueError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    captions = to_captions(raw)
    if not captions:
        print("ERROR: no speech recognized", file=sys.stderr)
        return 1
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(captions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.srt:
        write_srt(captions, args.srt, args.words_per_cue)

    print(json.dumps({
        "status": "ok",
        "backend": backend,
        "model": model_name,
        "words": len(captions),
        "durationSec": round(captions[-1]["endMs"] / 1000, 2),
        "captions": str(out),
        "srt": str(args.srt) if args.srt else None,
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
