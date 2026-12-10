#!/usr/bin/env python3
"""
Adaptive silence detector & Remotion cut-list generator for Prism Cut.

Uses FFmpeg EBU R128 loudnorm to compute an adaptive gating threshold, runs
silencedetect, inverts silent gaps into padded speech segments, and outputs
Remotion-ready frame timings (trimBeforeFrames, durationInFrames, punchZoom).
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def probe_video(video_path: Path) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {proc.stderr.strip()}")

    data = json.loads(proc.stdout)
    duration = float(data.get("format", {}).get("duration", 0.0))
    width = 1080
    height = 1920
    fps = 30.0
    has_audio = False

    for stream in data.get("streams", []):
        codec_type = stream.get("codec_type")
        if codec_type == "video":
            width = int(stream.get("width", width))
            height = int(stream.get("height", height))
            r_rate = stream.get("r_frame_rate", "30/1")
            if "/" in r_rate:
                num, den = r_rate.split("/", 1)
                if float(den) > 0:
                    fps = float(num) / float(den)
        elif codec_type == "audio":
            has_audio = True

    return {
        "width": width,
        "height": height,
        "sourceFps": round(fps, 3),
        "durationSec": round(duration, 4),
        "hasAudio": has_audio,
    }


def measure_loudness(video_path: Path) -> tuple[float, float]:
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-i",
        str(video_path),
        "-map",
        "0:a:0",
        "-af",
        "loudnorm=print_format=json",
        "-f",
        "null",
        os.devnull,
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg loudnorm failed: {proc.stderr[-500:]}")

    match = re.search(r"\{[^{}]*\"input_thresh\"[^{}]*\}", proc.stderr, re.DOTALL)
    if not match:
        return (-20.0, -35.0)

    loud_data = json.loads(match.group(0))
    input_i = float(loud_data.get("input_i", -20.0))
    input_thresh = float(loud_data.get("input_thresh", -35.0))
    if not math.isfinite(input_thresh) or input_thresh < -70.0:
        input_thresh = -35.0
    return (input_i, input_thresh)


def detect_silences(
    video_path: Path, noise_db: float, min_silence: float, duration: float
) -> list[tuple[float, float]]:
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-i",
        str(video_path),
        "-map",
        "0:a:0",
        "-af",
        f"silencedetect=noise={noise_db:.2f}dB:d={min_silence:.3f}",
        "-f",
        "null",
        os.devnull,
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg silencedetect failed: {proc.stderr[-500:]}")

    silences: list[tuple[float, float]] = []
    current_start: float | None = None

    for line in proc.stderr.splitlines():
        m_start = re.search(r"silence_start:\s*([0-9.+-]+)", line)
        if m_start:
            current_start = max(0.0, float(m_start.group(1)))
            continue
        m_end = re.search(r"silence_end:\s*([0-9.+-]+)", line)
        if m_end:
            end_val = min(duration, float(m_end.group(1)))
            start_val = 0.0 if current_start is None else current_start
            if end_val > start_val:
                silences.append((start_val, end_val))
            current_start = None

    if current_start is not None and current_start < duration:
        silences.append((current_start, duration))

    return silences


def build_speech_segments(
    silences: list[tuple[float, float]],
    duration: float,
    pad_before: float,
    pad_after: float,
    merge_gap: float,
    min_segment: float,
    fps: int,
) -> list[dict]:
    if duration <= 0:
        return []

    raw_keep: list[tuple[float, float]] = []
    cursor = 0.0
    for s_start, s_end in sorted(silences):
        if s_start > cursor:
            raw_keep.append((cursor, s_start))
        cursor = max(cursor, s_end)
    if cursor < duration:
        raw_keep.append((cursor, duration))

    if not raw_keep:
        raw_keep = [(0.0, duration)]

    padded: list[tuple[float, float]] = []
    for k_start, k_end in raw_keep:
        if (k_end - k_start) < min_segment:
            continue
        p_start = max(0.0, k_start - pad_before)
        p_end = min(duration, k_end + pad_after)
        padded.append((p_start, p_end))

    if not padded:
        padded = [(0.0, duration)]

    merged: list[tuple[float, float]] = [padded[0]]
    for p_start, p_end in padded[1:]:
        prev_start, prev_end = merged[-1]
        if p_start - prev_end <= merge_gap:
            merged[-1] = (prev_start, max(prev_end, p_end))
        else:
            merged.append((p_start, p_end))

    segments: list[dict] = []
    timeline_frame = 0
    for idx, (seg_start, seg_end) in enumerate(merged):
        trim_before = int(math.floor(seg_start * fps))
        end_frame = int(math.ceil(seg_end * fps))
        dur_frames = max(1, end_frame - trim_before)
        seg_dur = round(dur_frames / fps, 4)

        segments.append(
            {
                "index": idx,
                "startSec": round(seg_start, 4),
                "endSec": round(seg_end, 4),
                "durationSec": seg_dur,
                "trimBeforeFrames": trim_before,
                "durationInFrames": dur_frames,
                "timelineStartFrame": timeline_frame,
                "punchZoom": (idx % 2 == 1) and (seg_dur >= 1.2),
            }
        )
        timeline_frame += dur_frames

    return segments


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Detect silence and output a Remotion-ready speech cut list."
    )
    parser.add_argument("video", type=Path, help="Input video file path")
    parser.add_argument(
        "--min-silence",
        type=float,
        default=0.45,
        help="Minimum silence duration in seconds to cut (default: 0.45)",
    )
    parser.add_argument(
        "--pad-before",
        type=float,
        default=0.08,
        help="Padding kept before speech resumes, in seconds (default: 0.08)",
    )
    parser.add_argument(
        "--pad-after",
        type=float,
        default=0.10,
        help="Padding kept after speech ends, in seconds (default: 0.10)",
    )
    parser.add_argument(
        "--merge-gap",
        type=float,
        default=0.15,
        help="Merge adjacent speech clips closer than this gap in seconds (default: 0.15)",
    )
    parser.add_argument(
        "--min-segment",
        type=float,
        default=0.25,
        help="Discard speech blips shorter than this in seconds (default: 0.25)",
    )
    parser.add_argument(
        "--threshold-offset",
        type=float,
        default=0.0,
        help="Adjust adaptive dB threshold (-4 cuts less, +3 cuts more)",
    )
    parser.add_argument(
        "--fps",
        type=int,
        default=30,
        help="Target Remotion composition FPS (default: 30)",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Output JSON file path (prints to stdout if omitted)",
    )
    args = parser.parse_args()

    if not args.video.exists():
        print(f"Error: file not found: {args.video}", file=sys.stderr)
        return 1

    meta = probe_video(args.video)
    if not meta["hasAudio"]:
        segments = [
            {
                "index": 0,
                "startSec": 0.0,
                "endSec": meta["durationSec"],
                "durationSec": meta["durationSec"],
                "trimBeforeFrames": 0,
                "durationInFrames": max(1, int(math.ceil(meta["durationSec"] * args.fps))),
                "timelineStartFrame": 0,
                "punchZoom": False,
            }
        ]
        loudness_i, effective_thresh = None, None
        silences = []
    else:
        loudness_i, base_thresh = measure_loudness(args.video)
        effective_thresh = round(base_thresh + args.threshold_offset, 2)
        silences = detect_silences(
            args.video, effective_thresh, args.min_silence, meta["durationSec"]
        )
        segments = build_speech_segments(
            silences=silences,
            duration=meta["durationSec"],
            pad_before=args.pad_before,
            pad_after=args.pad_after,
            merge_gap=args.merge_gap,
            min_segment=args.min_segment,
            fps=args.fps,
        )

    total_kept_frames = sum(s["durationInFrames"] for s in segments)
    total_kept_sec = round(total_kept_frames / args.fps, 4)
    removed_sec = round(max(0.0, meta["durationSec"] - total_kept_sec), 4)

    result = {
        "source": args.video.name,
        "width": meta["width"],
        "height": meta["height"],
        "sourceFps": meta["sourceFps"],
        "targetFps": args.fps,
        "sourceDurationSec": meta["durationSec"],
        "keptDurationSec": total_kept_sec,
        "removedSilenceSec": removed_sec,
        "totalDurationInFrames": total_kept_frames,
        "loudnessI": loudness_i,
        "silenceThresholdDb": effective_thresh,
        "silenceCount": len(silences),
        "segments": segments,
    }

    payload = json.dumps(result, indent=2)
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(payload + "\n", encoding="utf-8")
        print(
            f"Wrote {len(segments)} segments ({total_kept_sec}s kept, "
            f"{removed_sec}s silence removed) -> {args.out}"
        )
    else:
        print(payload)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
