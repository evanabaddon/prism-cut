#!/usr/bin/env python3
"""
Optional TTS Hook Cold-Open Generator for Prism Cut (Workflow A & B).

Generates a punchy 2-4 second narrator hook voiceover (normalized to -14 LUFS)
plus exact word-level timestamps (`hook-tts.json`) to prepend before a slow-opening
podcast or talking-head clip.

100% OPTIONAL: Only run when the user requests a TTS hook / cold-open intro.
Pass the generated `hook-tts.json` into `scripts/sync_timeline.py --intro-json`
so all main podcast subtitles, SRT cues, and 3D anchors shift automatically with
zero drift!

Usage:
    python scripts/generate_hook_tts.py \
      --text "Ternyata lebih dari 80% orang Indonesia kurang vitamin ini, padahal tinggal di negara tropis!" \
      --voice id-ID-ArdiNeural --rate 6 --fps 30 \
      --out-dir public/audio --out-json src/data/hook-tts.json

    # Or bring your own recorded hook VO:
    python scripts/generate_hook_tts.py \
      --text "Hook text for captions" --vo-file my-hook.wav --fps 30 \
      --out-dir public/audio --out-json src/data/hook-tts.json
"""

import argparse
import asyncio
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path


def probe_duration_sec(audio_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {proc.stderr.strip()}")
    return float(proc.stdout.strip())


def normalize_hook_audio(src: Path, dst: Path, pad_tail_sec: float = 0.18) -> float:
    dst.parent.mkdir(parents=True, exist_ok=True)
    af = (
        f"highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=9,"
        f"apad=pad_dur={pad_tail_sec:.3f}"
    )
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-i",
        str(src),
        "-af",
        af,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        str(dst),
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg hook normalization failed:\n{proc.stderr[-600:]}")
    return probe_duration_sec(dst)


async def synth_edge_tts(text: str, voice: str, rate: int, pitch: int, out_mp3: Path) -> list[dict]:
    import edge_tts  # type: ignore

    kwargs = {"text": text, "voice": voice, "rate": f"{rate:+d}%"}
    if pitch != 0:
        kwargs["pitch"] = f"{pitch:+d}Hz"

    last_err = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(**kwargs)
            words: list[dict] = []
            with out_mp3.open("wb") as f:
                async for chunk in communicate.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        f.write(chunk["data"])
                    elif ctype == "WordBoundary":
                        start_ms = int(round(chunk["offset"] / 10_000))
                        dur_ms = int(round(chunk["duration"] / 10_000))
                        words.append(
                            {
                                "text": chunk["text"],
                                "startMs": start_ms,
                                "endMs": start_ms + max(60, dur_ms),
                                "isHook": True,
                            }
                        )
            return words
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            if attempt < 2:
                await asyncio.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"edge-tts failed after 3 attempts: {last_err}")


def estimate_word_timings(text: str, dur_sec: float) -> list[dict]:
    raw_words = [w for w in text.strip().split() if w]
    if not raw_words:
        return []
    total_chars = sum(max(2, len(w)) for w in raw_words)
    usable_ms = max(400.0, (dur_sec - 0.15) * 1000.0)
    cursor = 40.0
    out: list[dict] = []
    for w in raw_words:
        w_ms = usable_ms * (max(2, len(w)) / total_chars)
        out.append(
            {
                "text": w,
                "startMs": int(round(cursor)),
                "endMs": int(round(cursor + max(80.0, w_ms - 15.0))),
                "isHook": True,
            }
        )
        cursor += w_ms
    return out


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate an optional -14 LUFS TTS Hook Cold-Open voiceover + timing JSON."
    )
    parser.add_argument("--text", type=str, required=True, help="Short punchy hook script (1-2 sentences, ~2-4s)")
    parser.add_argument("--voice", type=str, default="id-ID-ArdiNeural", help="Edge TTS voice (default: id-ID-ArdiNeural)")
    parser.add_argument("--rate", type=int, default=6, help="Speech speed percent (default: +6 for snappy Shorts hook)")
    parser.add_argument("--pitch", type=int, default=0, help="Pitch Hz offset (default: 0 for maximum stability)")
    parser.add_argument("--vo-file", type=Path, default=None, help="Optional pre-recorded custom hook audio instead of TTS")
    parser.add_argument("--fps", type=int, default=30, help="Composition FPS (default: 30)")
    parser.add_argument("--pad-tail", type=float, default=0.18, help="Brief breath before cut into speaker (default: 0.18s)")
    parser.add_argument("--out-dir", type=Path, default=Path("public/audio"), help="Output directory for hook-tts.wav")
    parser.add_argument("--filename", type=str, default="hook-tts.wav", help="Output WAV filename (default: hook-tts.wav)")
    parser.add_argument("--out-json", type=Path, required=True, help="Output hook timing JSON (pass to sync_timeline.py --intro-json)")
    args = parser.parse_args()

    out_wav = args.out_dir / args.filename
    words: list[dict] = []

    if args.vo_file:
        if not args.vo_file.exists():
            print(f"Error: custom hook VO not found: {args.vo_file}", file=sys.stderr)
            return 1
        dur_sec = normalize_hook_audio(args.vo_file, out_wav, pad_tail_sec=args.pad_tail)
        words = estimate_word_timings(args.text, dur_sec - args.pad_tail)
    else:
        try:
            import edge_tts  # noqa: F401
        except ImportError:
            print("Error: 'edge-tts' not installed. Run: pip install -U edge-tts", file=sys.stderr)
            return 1
        with tempfile.TemporaryDirectory() as tmp:
            raw_mp3 = Path(tmp) / "hook-raw.mp3"
            words = asyncio.run(synth_edge_tts(args.text.strip(), args.voice, args.rate, args.pitch, raw_mp3))
            dur_sec = normalize_hook_audio(raw_mp3, out_wav, pad_tail_sec=args.pad_tail)
            if not words:
                words = estimate_word_timings(args.text, dur_sec - args.pad_tail)

    dur_frames = max(1, int(math.ceil(dur_sec * args.fps)))
    rel_audio = f"audio/{args.filename}"

    payload = {
        "enabled": True,
        "text": args.text.strip(),
        "voice": "custom-vo" if args.vo_file else args.voice,
        "audioFile": rel_audio,
        "fps": args.fps,
        "durationSec": round(dur_sec, 3),
        "durationInFrames": dur_frames,
        "words": words,
    }

    args.out_json.parent.mkdir(parents=True, exist_ok=True)
    args.out_json.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"Generated optional Hook Cold-Open ({dur_sec:.2f}s = {dur_frames} frames @ {args.fps}fps, {len(words)} words) -> {out_wav} & {args.out_json}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
