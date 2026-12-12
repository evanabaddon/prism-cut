#!/usr/bin/env python3
"""
Standalone Procedural BGM Generator & FFmpeg Sidechain Auto-Ducking Mixer for Prism Cut
(Works across Workflow A talking-head, Workflow B podcast clips, and Workflow C faceless videos).

Examples:
  # Generate a documentary-minimal bed auto-ducked against a podcast clip's speech:
  python scripts/mix_bgm.py --voice public/clip.mp4 --out public/audio/bgm-ducked.wav --mood documentary-minimal

  # Auto-duck your own custom BGM .mp3/.wav against any voiceover or video:
  python scripts/mix_bgm.py --voice public/audio/narration.wav --bgm my-track.mp3 --out public/audio/bgm-ducked.wav
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
from generate_tts import (  # noqa: E402
    BGM_MOODS,
    duck_bgm_against_voice,
    generate_ambient_pad_wav,
    probe_duration_sec,
)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate procedural multi-mood BGM or auto-duck custom BGM against speech via FFmpeg sidechaincompress."
    )
    parser.add_argument(
        "--voice",
        type=Path,
        required=True,
        help="Voice/video file used as the sidechain key (e.g., narration.wav or clip.mp4)",
    )
    parser.add_argument(
        "--out",
        type=Path,
        required=True,
        help="Output WAV path for the ducked BGM track (or mixed voice+BGM if --mix-voice is set)",
    )
    parser.add_argument(
        "--mood",
        choices=BGM_MOODS,
        default="warm-piano",
        help="Procedural BGM mood when --bgm is not provided (default: warm-piano)",
    )
    parser.add_argument(
        "--bgm",
        type=Path,
        default=None,
        help="Optional custom BGM file (.mp3/.wav). Loops/trims to voice duration before ducking.",
    )
    parser.add_argument("--threshold", type=float, default=0.025, help="Sidechain threshold (default: 0.025)")
    parser.add_argument("--ratio", type=float, default=7.0, help="Sidechain ducking ratio (default: 7.0)")
    parser.add_argument("--attack-ms", type=int, default=35, help="Attack time in ms (default: 35)")
    parser.add_argument("--release-ms", type=int, default=420, help="Release swell time in ms (default: 420)")
    parser.add_argument(
        "--mix-voice",
        action="store_true",
        help="Also mix the ducked BGM underneath the voice track into a single master WAV",
    )
    parser.add_argument(
        "--bgm-volume",
        type=float,
        default=0.18,
        help="BGM gain when --mix-voice is enabled (default: 0.18)",
    )
    args = parser.parse_args()

    if not args.voice.exists():
        print(f"Error: voice/video file not found: {args.voice}", file=sys.stderr)
        return 1
    if args.bgm is not None and not args.bgm.exists():
        print(f"Error: custom BGM file not found: {args.bgm}", file=sys.stderr)
        return 1

    dur_sec = probe_duration_sec(args.voice)
    if dur_sec <= 0.1:
        print(f"Error: could not determine duration of {args.voice}", file=sys.stderr)
        return 1

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        raw_bgm = tmp_dir / "raw_bgm.wav"
        ducked_bgm = tmp_dir / "ducked_bgm.wav"

        if args.bgm is not None:
            proc = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-stream_loop",
                    "-1",
                    "-i",
                    str(args.bgm),
                    "-t",
                    f"{dur_sec:.3f}",
                    "-af",
                    f"afade=t=in:st=0:d=1.2,afade=t=out:st={max(0.0, dur_sec - 1.8):.3f}:d=1.8",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    str(raw_bgm),
                ],
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                print(f"Error preparing custom BGM: {proc.stderr}", file=sys.stderr)
                return 1
            source_label = str(args.bgm)
        else:
            generate_ambient_pad_wav(raw_bgm, dur_sec, mood=args.mood)
            source_label = f"procedural:{args.mood}"

        duck_bgm_against_voice(
            raw_bgm,
            args.voice,
            ducked_bgm,
            threshold=args.threshold,
            ratio=args.ratio,
            attack_ms=args.attack_ms,
            release_ms=args.release_ms,
        )

        if args.mix_voice:
            proc_mix = subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(args.voice),
                    "-i",
                    str(ducked_bgm),
                    "-filter_complex",
                    f"[0:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono[v];"
                    f"[1:a]volume={args.bgm_volume},aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=mono[b];"
                    f"[v][b]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[m]",
                    "-map",
                    "[m]",
                    "-ar",
                    "48000",
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    str(args.out),
                ],
                capture_output=True,
                text=True,
            )
            if proc_mix.returncode != 0:
                print(f"Error mixing voice and ducked BGM: {proc_mix.stderr}", file=sys.stderr)
                return 1
        else:
            shutil.copy2(ducked_bgm, args.out)

    out_dur = round(probe_duration_sec(args.out), 3)
    print(
        json.dumps(
            {
                "status": "ok",
                "source": source_label,
                "voiceKey": str(args.voice),
                "mixedWithVoice": args.mix_voice,
                "durationSec": out_dur,
                "output": str(args.out),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
