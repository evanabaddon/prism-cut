#!/usr/bin/env python3
"""
Smart 16:9 -> 9:16 vertical reframing & 2-speaker podcast split engine for Prism Cut.

Modes:
  - auto (default): Uses OpenCV face tracking with dead-zone + EMA smoothing if
    opencv-python is installed; automatically detects 2 simultaneous speakers
    for podcast split-screen, or falls back cleanly to FFmpeg center crop.
  - face-track: Outputs smooth camera crop keyframes JSON (cropTrack.json) for
    Remotion objectPosition animation AND optionally renders a cropped 9:16 MP4.
  - podcast-split: Builds a crisp 1080x1920 top/bottom 2-speaker split-screen
    from a 16:9 two-person interview/podcast using pure FFmpeg (no OpenCV needed).
  - center: Fast 9:16 FFmpeg center crop (works with zero extra packages).
"""

import argparse
import json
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
    width, height, fps = 1920, 1080, 30.0
    for s in data.get("streams", []):
        if s.get("codec_type") == "video":
            width = int(s.get("width", width))
            height = int(s.get("height", height))
            r = s.get("r_frame_rate", "30/1")
            if "/" in r:
                n, d = r.split("/", 1)
                if float(d) > 0:
                    fps = float(n) / float(d)
            break
    return {
        "width": width,
        "height": height,
        "fps": round(fps, 3),
        "durationSec": round(duration, 4),
    }


def analyze_faces_opencv(
    video_path: Path, sample_fps: float, smoothing: float, deadzone: float
) -> dict:
    import cv2  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"OpenCV could not open: {video_path}")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(src_fps / max(0.5, sample_fps))))

    cascade_path = str(Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml")
    detector = cv2.CascadeClassifier(cascade_path)

    keyframes: list[dict] = []
    two_speaker_frames = 0
    sampled_frames = 0
    smoothed_cx = 0.5
    frame_idx = 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if frame_idx % step == 0:
            sampled_frames += 1
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = detector.detectMultiScale(
                gray, scaleFactor=1.15, minNeighbors=5, minSize=(48, 48)
            )
            if len(faces) >= 2:
                # Check if two largest faces are horizontally separated (2-person podcast)
                sorted_f = sorted(faces, key=lambda b: b[2] * b[3], reverse=True)[:2]
                c1 = (sorted_f[0][0] + sorted_f[0][2] * 0.5) / width
                c2 = (sorted_f[1][0] + sorted_f[1][2] * 0.5) / width
                if abs(c1 - c2) >= 0.25:
                    two_speaker_frames += 1

            if len(faces) >= 1:
                largest = max(faces, key=lambda b: b[2] * b[3])
                target_cx = (largest[0] + largest[2] * 0.5) / width
                if abs(target_cx - smoothed_cx) > deadzone:
                    smoothed_cx = smoothed_cx + smoothing * (target_cx - smoothed_cx)

            crop_w = int(round(height * 9 / 16))
            crop_x = int(round(smoothed_cx * width - crop_w / 2))
            crop_x = max(0, min(max(0, width - crop_w), crop_x))

            keyframes.append(
                {
                    "timeSec": round(frame_idx / src_fps, 3),
                    "frame": frame_idx,
                    "centerXNorm": round(smoothed_cx, 4),
                    "cropX": crop_x,
                    "facesDetected": int(len(faces)),
                }
            )
        frame_idx += 1

    cap.release()
    two_speaker_ratio = (
        two_speaker_frames / sampled_frames if sampled_frames > 0 else 0.0
    )
    return {
        "twoSpeakerRatio": round(two_speaker_ratio, 3),
        "recommendedMode": "podcast-split" if two_speaker_ratio >= 0.35 else "face-track",
        "keyframes": keyframes,
    }


def render_podcast_split(
    video_path: Path, out_mp4: Path, out_width: int = 1080, out_height: int = 1920, target_fps: int = 30
) -> None:
    half_h = (out_height - 8) // 2  # 8px dark sleek divider between speakers
    filter_complex = (
        f"[0:v]setpts=PTS-STARTPTS,fps={target_fps},split=2[left][right];"
        f"[left]crop=iw/2:ih:0:0,scale={out_width}:{half_h}:force_original_aspect_ratio=increase,"
        f"crop={out_width}:{half_h}[top];"
        f"[right]crop=iw/2:ih:iw/2:0,scale={out_width}:{half_h}:force_original_aspect_ratio=increase,"
        f"crop={out_width}:{half_h}[bot];"
        f"[top]pad={out_width}:{half_h + 8}:0:0:color=#09090B[top_pad];"
        f"[top_pad][bot]vstack=inputs=2[v];"
        f"[0:a]asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0[a]"
    )
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-fflags",
        "+genpts",
        "-i",
        str(video_path),
        "-filter_complex",
        filter_complex,
        "-map",
        "[v]",
        "-map",
        "[a]",
        "-r",
        str(target_fps),
        "-vsync",
        "cfr",
        "-c:v",
        "libx264",
        "-g",
        str(target_fps),
        "-keyint_min",
        str(target_fps),
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-avoid_negative_ts",
        "make_zero",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg podcast-split failed:\n{proc.stderr[-600:]}")


def render_center_or_weighted_crop(
    video_path: Path,
    out_mp4: Path,
    center_x_norm: float,
    out_width: int = 1080,
    out_height: int = 1920,
    target_fps: int = 30,
) -> None:
    meta = probe_video(video_path)
    src_w, src_h = meta["width"], meta["height"]
    crop_w = min(src_w, int(round(src_h * (out_width / out_height))))
    crop_x = int(round(center_x_norm * src_w - crop_w / 2))
    crop_x = max(0, min(max(0, src_w - crop_w), crop_x))

    vf = (
        f"setpts=PTS-STARTPTS,fps={target_fps},"
        f"crop={crop_w}:{src_h}:{crop_x}:0,"
        f"scale={out_width}:{out_height}:flags=lanczos"
    )
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-fflags",
        "+genpts",
        "-i",
        str(video_path),
        "-vf",
        vf,
        "-af",
        "asetpts=PTS-STARTPTS,aresample=async=1:first_pts=0",
        "-map",
        "0:v:0",
        "-map",
        "0:a?",
        "-r",
        str(target_fps),
        "-vsync",
        "cfr",
        "-c:v",
        "libx264",
        "-g",
        str(target_fps),
        "-keyint_min",
        str(target_fps),
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-avoid_negative_ts",
        "make_zero",
        "-movflags",
        "+faststart",
        str(out_mp4),
    ]
    proc = run_cmd(cmd)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg vertical crop failed:\n{proc.stderr[-600:]}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Smart 16:9 -> 9:16 face-tracking crop & 2-speaker podcast split."
    )
    parser.add_argument("video", type=Path, help="Input 16:9 video path")
    parser.add_argument(
        "--mode",
        choices=["auto", "face-track", "podcast-split", "center"],
        default="auto",
        help="Reframing strategy (default: auto)",
    )
    parser.add_argument(
        "--out-video",
        type=Path,
        default=None,
        help="Optional output 9:16 MP4 path",
    )
    parser.add_argument(
        "--out-track",
        type=Path,
        default=None,
        help="Optional output JSON path for Remotion smooth cropTrack keyframes",
    )
    parser.add_argument(
        "--sample-fps",
        type=float,
        default=4.0,
        help="Face-detection sample rate per second (default: 4.0)",
    )
    parser.add_argument(
        "--smoothing",
        type=float,
        default=0.18,
        help="EMA camera smoothing factor 0.05..0.5 (lower = smoother, default: 0.18)",
    )
    parser.add_argument(
        "--deadzone",
        type=float,
        default=0.04,
        help="Ignore micro head movements smaller than this normalized width (default: 0.04)",
    )
    parser.add_argument(
        "--width",
        type=int,
        default=1080,
        help="Target vertical width (default: 1080)",
    )
    parser.add_argument(
        "--height",
        type=int,
        default=1920,
        help="Target vertical height (default: 1920)",
    )
    args = parser.parse_args()

    if not args.video.exists():
        print(f"Error: file not found: {args.video}", file=sys.stderr)
        return 1

    meta = probe_video(args.video)
    opencv_available = False
    try:
        import cv2  # noqa: F401

        opencv_available = True
    except ImportError:
        opencv_available = False

    selected_mode = args.mode
    track_data: dict = {
        "source": args.video.name,
        "sourceWidth": meta["width"],
        "sourceHeight": meta["height"],
        "sourceFps": meta["fps"],
        "durationSec": meta["durationSec"],
        "opencvAvailable": opencv_available,
        "keyframes": [],
    }

    if selected_mode in ("auto", "face-track") and opencv_available:
        analysis = analyze_faces_opencv(
            args.video, args.sample_fps, args.smoothing, args.deadzone
        )
        track_data["twoSpeakerRatio"] = analysis["twoSpeakerRatio"]
        track_data["keyframes"] = analysis["keyframes"]
        if selected_mode == "auto":
            selected_mode = analysis["recommendedMode"]
    elif selected_mode in ("auto", "face-track") and not opencv_available:
        track_data["note"] = (
            "opencv-python not installed; fell back to center crop. "
            "Install 'pip install opencv-python' for active face tracking."
        )
        selected_mode = "center"

    track_data["appliedMode"] = selected_mode

    if args.out_track:
        args.out_track.parent.mkdir(parents=True, exist_ok=True)
        args.out_track.write_text(
            json.dumps(track_data, indent=2) + "\n", encoding="utf-8"
        )

    if args.out_video:
        if selected_mode == "podcast-split":
            render_podcast_split(args.video, args.out_video, args.width, args.height)
        else:
            kfs = track_data["keyframes"]
            median_cx = (
                sorted(k["centerXNorm"] for k in kfs)[len(kfs) // 2] if kfs else 0.5
            )
            render_center_or_weighted_crop(
                args.video, args.out_video, median_cx, args.width, args.height
            )
        track_data["outputVideo"] = str(args.out_video)

    summary = {k: v for k, v in track_data.items() if k != "keyframes"}
    summary["keyframeCount"] = len(track_data["keyframes"])
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
