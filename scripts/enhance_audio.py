#!/usr/bin/env python3
"""
Studio-grade voice enhancement & -14 LUFS loudness normalizer for Prism Cut.

Uses FFmpeg two-pass EBU R128 loudness normalization (standard for TikTok,
Instagram Reels, and YouTube Shorts) combined with optional voice cleanup
(high-pass rumble cut, light denoise, gentle compression, vocal presence).
Video streams are copied losslessly (-c:v copy) for maximum speed.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

VOICE_CHAINS = {
    "podcast": (
        "highpass=f=85,"
        "afftdn=nf=-25,"
        "acompressor=threshold=-20dB:ratio=2.8:attack=15:release=140:makeup=2,"
        "equalizer=f=3200:t=q:w=1.2:g=2.2"
    ),
    "natural": (
        "highpass=f=75,"
        "acompressor=threshold=-22dB:ratio=2.0:attack=20:release=160:makeup=1"
    ),
    "loudnorm-only": "",
}


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def analyze_pass1(
    input_path: Path, pre_chain: str, target_i: float, target_tp: float, target_lra: float
) -> dict:
    ln = f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json"
    af = f"{pre_chain},{ln}" if pre_chain else ln
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-i",
        str(input_path),
        "-map",
        "0:a:0",
        "-af",
        af,
        "-f",
        "null",
        os.devnull,
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg pass 1 failed: {proc.stderr[-500:]}")

    match = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.DOTALL)
    if not match:
        raise RuntimeError("Could not parse loudnorm JSON stats from FFmpeg output.")
    return json.loads(match.group(0))


def render_pass2(
    input_path: Path,
    output_path: Path,
    pre_chain: str,
    stats: dict,
    target_i: float,
    target_tp: float,
    target_lra: float,
) -> None:
    ln = (
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}"
        f":measured_I={stats['input_i']}"
        f":measured_TP={stats['input_tp']}"
        f":measured_LRA={stats['input_lra']}"
        f":measured_thresh={stats['input_thresh']}"
        f":offset={stats['target_offset']}"
        f":linear=true:print_format=summary"
    )
    af = f"{pre_chain},{ln}" if pre_chain else ln

    output_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-i",
        str(input_path),
        "-map",
        "0:v?",
        "-map",
        "0:a:0",
        "-c:v",
        "copy",
        "-af",
        af,
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-movflags",
        "+faststart",
        str(output_path),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg pass 2 failed: {proc.stderr[-500:]}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Enhance voice and normalize loudness to -14 LUFS for short-form video."
    )
    parser.add_argument("input", type=Path, help="Input video or audio file")
    parser.add_argument(
        "--out",
        type=Path,
        required=True,
        help="Output file path (e.g. public/raw-clean.mp4)",
    )
    parser.add_argument(
        "--preset",
        choices=list(VOICE_CHAINS.keys()),
        default="podcast",
        help="Voice cleanup preset (default: podcast)",
    )
    parser.add_argument(
        "--target-lufs",
        type=float,
        default=-14.0,
        help="Target integrated loudness in LUFS (default: -14.0)",
    )
    parser.add_argument(
        "--true-peak",
        type=float,
        default=-1.5,
        help="True peak ceiling in dBTP (default: -1.5)",
    )
    parser.add_argument(
        "--lra",
        type=float,
        default=11.0,
        help="Loudness range target in LU (default: 11.0)",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(f"Error: input not found: {args.input}", file=sys.stderr)
        return 1

    pre_chain = VOICE_CHAINS[args.preset]
    stats = analyze_pass1(
        args.input, pre_chain, args.target_lufs, args.true_peak, args.lra
    )
    render_pass2(
        args.input, args.out, pre_chain, stats, args.target_lufs, args.true_peak, args.lra
    )

    report = {
        "input": str(args.input),
        "output": str(args.out),
        "preset": args.preset,
        "measuredInputLufs": float(stats["input_i"]),
        "measuredInputTruePeak": float(stats["input_tp"]),
        "targetLufs": args.target_lufs,
        "truePeakCeiling": args.true_peak,
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
