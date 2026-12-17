#!/usr/bin/env python3
"""
Zero-Token Automated Video & Audio QA Gate + 3x2 Contact Sheet Generator for Prism Cut.

Runs locally via FFmpeg/FFprobe (0 LLM tokens!) across Workflow A, B, and C renders:
  1. Stream & A/V sync parity check (resolution, FPS, audio/video duration diff).
  2. Black-frame / blank-screen detection (`blackdetect`).
  3. Frozen-frame detection (`freezedetect` >= 2.8s), with timestamps.
  4. Broadcast loudness & clipping audit (`loudnorm`: target -14 LUFS, true peak < -0.3 dBTP).
  5. Dead-air detection (`silencedetect` >= 2.5s below -45 dB): dropped VO, missing BGM.
  6. Spec gate (--expect-size / --expect-fps / --expect-duration): wrong composition or truncated render.
  7. Still gate (--still cover.png[:WxH]): missing, wrong size, or blank one-colour covers.
  8. Face gate (--expect-faces, needs OpenCV): spans of 3s+ with no face in frame, where a speaker crop drifted
     onto a mic, a screen or a wall; every other check passes such a render.
  9. Generates ONE 3x2 (6-frame) contact sheet PNG (`--contact-sheet`) so the agent
     only inspects 1 image instead of 6 (6x vision token savings!).

Usage:
    python scripts/verify_render.py path/to/video.mp4 \
      --contact-sheet path/to/qa-contact-sheet.png \
      --out-json path/to/qa-report.json \
      --expect-size 1080x1920 --expect-fps 30 --expect-duration 58.2 \
      --still out/cover.png:1080x1920 --still out/thumbnail.png:1280x720
"""

import argparse
import json
import math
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


def probe_streams(video_path: Path) -> dict:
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

    fmt_dur = float(data.get("format", {}).get("duration", 0.0))
    file_size_mb = round(video_path.stat().st_size / (1024 * 1024), 2)
    width = height = 0
    fps = 0.0
    v_dur = fmt_dur
    a_dur = 0.0
    has_audio = False

    for s in data.get("streams", []):
        ct = s.get("codec_type")
        if ct == "video":
            width = int(s.get("width", 0))
            height = int(s.get("height", 0))
            if s.get("duration"):
                v_dur = float(s["duration"])
            r = s.get("avg_frame_rate") or s.get("r_frame_rate", "30/1")
            if "/" in r:
                n, d = r.split("/", 1)
                if float(d) > 0:
                    fps = round(float(n) / float(d), 3)
        elif ct == "audio":
            has_audio = True
            a_dur = float(s.get("duration") or fmt_dur)

    av_diff_ms = round(abs(v_dur - a_dur) * 1000, 1) if has_audio else 0.0
    return {
        "file": str(video_path),
        "fileSizeMb": file_size_mb,
        "width": width,
        "height": height,
        "fps": fps,
        "durationSec": round(fmt_dur, 3),
        "videoDurationSec": round(v_dur, 3),
        "audioDurationSec": round(a_dur, 3),
        "hasAudio": has_audio,
        "avDurationDiffMs": av_diff_ms,
    }


def check_visual_defects(video_path: Path, duration_sec: float, min_black_sec: float = 0.4, min_freeze_sec: float = 2.8) -> dict:
    vf = f"blackdetect=d={min_black_sec}:pix_th=0.08,freezedetect=n=-50dB:d={min_freeze_sec}"
    proc = run_cmd(["ffmpeg", "-hide_banner", "-i", str(video_path), "-vf", vf, "-an", "-f", "null", "-"])
    black_events = []
    freeze_events: list[dict] = []
    for line in proc.stderr.splitlines():
        mb = re.search(r"black_start:([0-9.]+)\s+black_end:([0-9.]+)\s+black_duration:([0-9.]+)", line)
        if mb:
            black_events.append({
                "startSec": round(float(mb.group(1)), 2),
                "endSec": round(float(mb.group(2)), 2),
                "durationSec": round(float(mb.group(3)), 2),
            })
        fs = re.search(r"freeze_start:\s*([0-9.]+)", line)
        if fs:
            freeze_events.append({"startSec": round(float(fs.group(1)), 2)})
        fd = re.search(r"freeze_duration:\s*([0-9.]+)", line)
        if fd and freeze_events:
            freeze_events[-1]["durationSec"] = round(float(fd.group(1)), 2)
        fe = re.search(r"freeze_end:\s*([0-9.]+)", line)
        if fe and freeze_events:
            freeze_events[-1]["endSec"] = round(float(fe.group(1)), 2)
    for f in freeze_events:
        f.setdefault("endSec", round(duration_sec, 2))
        f.setdefault("durationSec", round(f["endSec"] - f["startSec"], 2))
    return {
        "blackFramesCount": len(black_events),
        "blackEvents": black_events,
        "frozenSegmentsCount": len(freeze_events),
        "freezeEvents": freeze_events,
    }


def check_audio(video_path: Path, duration_sec: float, silence_db: float = -45.0, min_silence_sec: float = 2.5) -> dict:
    """One decode pass: dead-air spans (silencedetect) + integrated loudness / true peak (loudnorm)."""
    af = f"silencedetect=n={silence_db}dB:d={min_silence_sec},loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json"
    proc = run_cmd(["ffmpeg", "-hide_banner", "-i", str(video_path), "-vn", "-af", af, "-f", "null", "-"])
    silences: list[dict] = []
    for line in proc.stderr.splitlines():
        ms = re.search(r"silence_start:\s*(-?[0-9.]+)", line)
        if ms:
            silences.append({"startSec": round(max(0.0, float(ms.group(1))), 2)})
        me = re.search(r"silence_end:\s*([0-9.]+)", line)
        if me and silences:
            silences[-1]["endSec"] = round(float(me.group(1)), 2)
    for s in silences:
        s.setdefault("endSec", round(duration_sec, 2))
        s["durationSec"] = round(s["endSec"] - s["startSec"], 2)
    report: dict = {
        "measured": False,
        "silenceEvents": silences,
        "silentSec": round(sum(s["durationSec"] for s in silences), 2),
    }
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.DOTALL)
    if m:
        info = json.loads(m.group(0))
        lufs = float(info.get("input_i", -99.0))
        if not math.isfinite(lufs):
            return report
        report.update({
            "measured": True,
            "integratedLufs": round(lufs, 2),
            "truePeakDbtp": round(float(info.get("input_tp", 0.0)), 2),
            "loudnessRangeLu": round(float(info.get("input_lra", 0.0)), 2),
        })
    return report


def faceless_spans(times: list[float], found: list[bool], step_sec: float, min_gap_sec: float) -> list[dict]:
    """Runs of samples without a face lasting at least min_gap_sec, as {startSec, endSec}."""
    spans: list[dict] = []
    start = None
    for t, hit in zip([*times, None], [*found, True]):
        if not hit and start is None:
            start = t
        elif hit and start is not None:
            end = t if t is not None else times[-1] + step_sec
            if end - start >= min_gap_sec:
                spans.append({"startSec": round(start, 2), "endSec": round(end, 2)})
            start = None
    return spans


def check_faces(video_path: Path, step_sec: float = 0.5, min_gap_sec: float = 3.0) -> dict:
    """Sample a frame every step_sec and look for a frontal or profile face (the smart_crop.py cascades)."""
    try:
        import cv2  # type: ignore
    except ImportError:
        return {"checked": False, "reason": "OpenCV not installed (pip install 'opencv-python-headless<5')"}
    if not hasattr(cv2, "CascadeClassifier"):
        return {"checked": False, "reason": f"OpenCV {cv2.__version__} has no CascadeClassifier (pin opencv-python-headless<5)"}
    hdir = Path(cv2.data.haarcascades)
    frontal = cv2.CascadeClassifier(str(hdir / "haarcascade_frontalface_alt2.xml"))
    profile = cv2.CascadeClassifier(str(hdir / "haarcascade_profileface.xml"))
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return {"checked": False, "reason": f"OpenCV could not open {video_path.name}"}
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    every = max(1, int(round(fps * step_sec)))
    times: list[float] = []
    found: list[bool] = []
    idx = 0
    while cap.grab():
        if idx % every == 0:
            ok, frame = cap.retrieve()
            if not ok:
                break
            height, width = frame.shape[:2]
            gray = cv2.cvtColor(cv2.resize(frame, (360, max(1, round(height * 360 / width)))), cv2.COLOR_BGR2GRAY)
            hit = any(
                len(det.detectMultiScale(img, scaleFactor=1.12, minNeighbors=4, minSize=(40, 40))) > 0
                for det, img in ((frontal, gray), (profile, gray), (profile, cv2.flip(gray, 1)))
            )
            times.append(idx / fps)
            found.append(hit)
        idx += 1
    cap.release()
    if not times:
        return {"checked": False, "reason": "no frames decoded"}
    return {
        "checked": True,
        "samples": len(times),
        "faceShare": round(sum(found) / len(found), 3),
        "facelessSpans": faceless_spans(times, found, every / fps, min_gap_sec),
    }


def parse_size(value: str) -> tuple[int, int]:
    m = re.fullmatch(r"(\d+)x(\d+)", value.strip())
    if not m:
        raise argparse.ArgumentTypeError(f"expected WIDTHxHEIGHT like 1080x1920, got {value!r}")
    return int(m.group(1)), int(m.group(2))


def parse_still(value: str) -> tuple[Path, tuple[int, int] | None]:
    path, sep, size = value.rpartition(":")
    if sep and re.fullmatch(r"\d+x\d+", size):
        return Path(path), parse_size(size)
    return Path(value), None


def check_still(path: Path, expect: tuple[int, int] | None) -> dict:
    """Size + luma spread of a cover/thumbnail PNG; a spread under 10 means one flat colour."""
    result: dict = {"file": str(path), "exists": path.is_file()}
    if not result["exists"]:
        return result
    probe = run_cmd(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                     "-of", "json", str(path)])
    streams = json.loads(probe.stdout or "{}").get("streams") or [{}]
    result["width"], result["height"] = int(streams[0].get("width", 0)), int(streams[0].get("height", 0))
    if expect:
        result["expected"] = f"{expect[0]}x{expect[1]}"
    stats = run_cmd(["ffmpeg", "-hide_banner", "-i", str(path), "-vf", "signalstats,metadata=print", "-f", "null", "-"])
    lo = re.search(r"lavfi\.signalstats\.YMIN=([0-9.]+)", stats.stderr)
    hi = re.search(r"lavfi\.signalstats\.YMAX=([0-9.]+)", stats.stderr)
    if lo and hi:
        result["lumaSpread"] = round(float(hi.group(1)) - float(lo.group(1)), 1)
    return result


def build_contact_sheet(video_path: Path, duration_sec: float, out_png: Path, tile_w: int = 360) -> None:
    """Extract 6 evenly spaced frames across the video and tile into one crisp 3x2 PNG."""
    out_png.parent.mkdir(parents=True, exist_ok=True)
    # Avoid very first/last fade frames by sampling at 6%, 23%, 41%, 59%, 77%, 93%
    fracs = [0.06, 0.23, 0.41, 0.59, 0.77, 0.93]
    timestamps = [max(0.1, min(max(0.1, duration_sec - 0.1), duration_sec * f)) for f in fracs]

    cmd = ["ffmpeg", "-y", "-hide_banner"]
    for t in timestamps:
        cmd.extend(["-ss", f"{t:.3f}", "-i", str(video_path)])

    filter_parts = []
    for i in range(6):
        filter_parts.append(f"[{i}:v]scale={tile_w}:-2,setsar=1[v{i}]")
    filter_parts.append("[v0][v1][v2]hstack=inputs=3[top]")
    filter_parts.append("[v3][v4][v5]hstack=inputs=3[bot]")
    filter_parts.append("[top][bot]vstack=inputs=2[grid]")

    cmd.extend(["-filter_complex", ";".join(filter_parts), "-map", "[grid]", "-frames:v", "1", str(out_png)])
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"Contact sheet generation failed:\n{proc.stderr[-600:]}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Zero-token automated video/audio QA gate + 3x2 visual contact sheet generator."
    )
    parser.add_argument("video", type=Path, help="Rendered MP4 file to inspect")
    parser.add_argument("--contact-sheet", type=Path, default=None,
                        help="Optional path to save 3x2 (6-frame) QA contact sheet PNG")
    parser.add_argument("--out-json", type=Path, default=None, help="Optional path to save full JSON QA report")
    parser.add_argument("--target-lufs", type=float, default=-14.0, help="Target broadcast loudness in LUFS (default: -14.0)")
    parser.add_argument("--expect-size", type=parse_size, help="Required WIDTHxHEIGHT, e.g. 1080x1920")
    parser.add_argument("--expect-fps", type=float, help="Required frame rate, e.g. 30")
    parser.add_argument("--expect-duration", type=float, help="Required duration in seconds (composition length)")
    parser.add_argument("--duration-tolerance", type=float, default=0.15,
                        help="Allowed --expect-duration difference in seconds (default: 0.15)")
    parser.add_argument("--still", type=parse_still, action="append", default=[], metavar="PNG[:WxH]",
                        help="Cover/thumbnail to gate: must exist, match WxH when given, and not be one flat colour (repeatable)")
    parser.add_argument("--max-silence", type=float, default=2.5,
                        help="Warn on dead air at least this long, in seconds (default: 2.5)")
    parser.add_argument("--expect-faces", action="store_true",
                        help="Warn on 3s+ spans with no face in frame (speaker crops; needs OpenCV)")
    args = parser.parse_args()

    if not args.video.exists():
        print(f"Error: video file not found: {args.video}", file=sys.stderr)
        return 1

    stream_info = probe_streams(args.video)
    visual_qa = check_visual_defects(args.video, stream_info["videoDurationSec"])
    audio_qa = (
        check_audio(args.video, stream_info["audioDurationSec"], min_silence_sec=args.max_silence)
        if stream_info["hasAudio"] else {"measured": False, "silenceEvents": [], "silentSec": 0.0}
    )
    stills = [check_still(path, size) for path, size in args.still]
    face_qa = check_faces(args.video) if args.expect_faces else None

    issues: list[str] = []
    warnings: list[str] = []

    if stream_info["width"] == 0 or stream_info["durationSec"] <= 0:
        issues.append("Invalid or empty video stream.")
    if not stream_info["hasAudio"]:
        warnings.append("Video has no audio stream.")
    if stream_info["avDurationDiffMs"] > 250:
        warnings.append(f"A/V duration mismatch is {stream_info['avDurationDiffMs']}ms (>250ms).")
    if args.expect_size and (stream_info["width"], stream_info["height"]) != args.expect_size:
        issues.append(
            f"Rendered {stream_info['width']}x{stream_info['height']}, expected {args.expect_size[0]}x{args.expect_size[1]}."
        )
    if args.expect_fps and abs(stream_info["fps"] - args.expect_fps) > 0.01:
        issues.append(f"Rendered at {stream_info['fps']} fps, expected {args.expect_fps:g}.")
    if args.expect_duration is not None and abs(stream_info["videoDurationSec"] - args.expect_duration) > args.duration_tolerance:
        issues.append(
            f"Video is {stream_info['videoDurationSec']}s, expected {args.expect_duration:g}s "
            f"(±{args.duration_tolerance:g}s): truncated render or wrong composition length."
        )
    if visual_qa["blackFramesCount"] > 0:
        issues.append(f"Detected {visual_qa['blackFramesCount']} black-screen segment(s): {visual_qa['blackEvents']}")
    if visual_qa["frozenSegmentsCount"] > 0:
        warnings.append(f"Detected {visual_qa['frozenSegmentsCount']} frozen-frame segment(s) >= 2.8s: {visual_qa['freezeEvents']}")
    if audio_qa["silenceEvents"]:
        audio_len = stream_info["audioDurationSec"] or stream_info["durationSec"]
        if audio_len and audio_qa["silentSec"] >= 0.5 * audio_len:
            issues.append(f"Audio is silent for {audio_qa['silentSec']}s of {audio_len}s: missing narration or muted mix.")
        else:
            warnings.append(f"Dead air >= {args.max_silence:g}s at: {audio_qa['silenceEvents']}")
    if audio_qa.get("measured"):
        lufs = audio_qa["integratedLufs"]
        tp = audio_qa["truePeakDbtp"]
        if abs(lufs - args.target_lufs) > 2.5:
            warnings.append(f"Loudness {lufs} LUFS deviates >2.5 LU from target {args.target_lufs} LUFS.")
        if tp > -0.3:
            warnings.append(f"Audio true peak {tp} dBTP is near/above clipping (-0.3 dBTP).")
    if face_qa is not None and not face_qa["checked"]:
        warnings.append(f"Face check skipped: {face_qa['reason']}.")
    elif face_qa is not None and face_qa["facelessSpans"]:
        spans = ", ".join(f"{s['startSec']:g}-{s['endSec']:g}s" for s in face_qa["facelessSpans"])
        warnings.append(f"No face in frame at {spans}: the crop may have left the speaker (check the contact sheet).")
    for still in stills:
        name = Path(still["file"]).name
        if not still["exists"]:
            issues.append(f"Still {still['file']} is missing.")
            continue
        if still.get("expected") and f"{still['width']}x{still['height']}" != still["expected"]:
            issues.append(f"Still {name} is {still['width']}x{still['height']}, expected {still['expected']}.")
        if still.get("lumaSpread", 255) < 10:
            issues.append(f"Still {name} is one flat colour (luma spread {still['lumaSpread']}): blank cover.")

    if args.contact_sheet:
        build_contact_sheet(args.video, stream_info["durationSec"], args.contact_sheet)

    status = "FAIL" if issues else ("PASS_WITH_WARNINGS" if warnings else "PASS")
    report = {
        "status": status,
        "streams": stream_info,
        "visualQa": visual_qa,
        "audioQa": audio_qa,
        "stills": stills,
        "faceQa": face_qa,
        "issues": issues,
        "warnings": warnings,
        "contactSheet": str(args.contact_sheet) if args.contact_sheet else None,
    }

    if args.out_json:
        args.out_json.parent.mkdir(parents=True, exist_ok=True)
        args.out_json.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print(json.dumps(report, indent=2))
    return 1 if issues else 0


if __name__ == "__main__":
    raise SystemExit(main())
