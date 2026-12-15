#!/usr/bin/env python3
"""
YouTube Long Chapters Exporter & Lossless Chunked Render Concatenator for Prism Cut.

1. Generate YouTube Description Chapters (00:00 ...) from a scenes/storyboard JSON:
   python scripts/export_chapters.py --scenes src/data/chapters.json --fps 30 --out ready-to-upload/chapters.txt

2. Losslessly stitch chunked chapter MP4 renders (zero re-encoding, <1s!) for 5-20 min YouTube Long videos:
   python scripts/export_chapters.py --concat out/part-01.mp4 out/part-02.mp4 out/part-03.mp4 --out ready-to-upload/final-long.mp4
"""

import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path


def format_yt_timestamp(seconds: float) -> str:
    total = max(0, int(round(seconds)))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def export_chapters(scenes_path: Path, fps: int, out_path: Path | None) -> int:
    data = json.loads(scenes_path.read_text(encoding="utf-8"))
    scenes = data.get("scenes", data) if isinstance(data, dict) else data
    if not isinstance(scenes, list) or not scenes:
        print("Error: expected a JSON array of scenes or an object with a 'scenes' list.", file=sys.stderr)
        return 1

    def is_chapter_marker(sc: object) -> bool:
        if not isinstance(sc, dict):
            return False
        data_obj = sc.get("data")
        return bool(str(sc.get("chapterTitle", "")).strip()) or (
            isinstance(data_obj, dict) and data_obj.get("kind") == "chapter-title"
        )

    explicit_markers = any(is_chapter_marker(sc) for sc in scenes)
    lines: list[str] = []
    seen_ts: set[str] = set()
    for idx, sc in enumerate(scenes):
        if explicit_markers and idx > 0 and not is_chapter_marker(sc):
            continue
        if not isinstance(sc, dict):
            continue
        start_frame = int(sc.get("startFrame", 0))
        sec = start_frame / max(1, fps)
        ts = "00:00" if idx == 0 else format_yt_timestamp(sec)
        # Prefer explicit chapterTitle, then chapter-title scene title, then scene heading
        title = str(sc.get("chapterTitle", "")).strip()
        if not title and isinstance(sc.get("data"), dict):
            d = sc["data"]
            if d.get("kind") == "chapter-title":
                lbl = str(d.get("chapterLabel", "")).strip()
                ttl = str(d.get("title", "")).strip()
                title = f"{lbl}: {ttl}".strip(": ")
            else:
                title = str(d.get("headline") or d.get("heading") or d.get("subject") or "").strip()
        if not title:
            # Never fall back to beatTag: it holds internal labels (hook, twist, punchline).
            title = f"Bagian {len(lines) + 1}"

        if ts in seen_ts:
            continue
        seen_ts.add(ts)
        lines.append(f"{ts} {title}")

    text = "\n".join(lines) + "\n"
    if out_path is not None:
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(text, encoding="utf-8")
    print(text, end="")
    return 0


def concat_parts(parts: list[Path], out_mp4: Path) -> int:
    for p in parts:
        if not p.exists():
            print(f"Error: part file not found: {p}", file=sys.stderr)
            return 1

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        list_file = Path(tmp) / "concat_list.txt"
        list_file.write_text(
            "\n".join(f"file '{p.resolve().as_posix()}'" for p in parts) + "\n",
            encoding="utf-8",
        )
        proc = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "concat",
                "-safe",
                "0",
                "-i",
                str(list_file),
                "-c",
                "copy",
                "-movflags",
                "+faststart",
                str(out_mp4),
            ],
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            print(f"Error: FFmpeg concat failed: {proc.stderr}", file=sys.stderr)
            return 1

    size_mb = round(out_mp4.stat().st_size / (1024 * 1024), 2)
    print(json.dumps({"status": "ok", "parts": len(parts), "output": str(out_mp4), "sizeMb": size_mb}, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Export YouTube 00:00 Chapters or losslessly concatenate chunked long-form MP4 renders."
    )
    parser.add_argument("--scenes", type=Path, default=None, help="JSON file containing scenes[] with startFrame & chapterTitle")
    parser.add_argument("--fps", type=int, default=30, help="Video FPS (default: 30)")
    parser.add_argument("--concat", type=Path, nargs="+", default=None, help="Ordered list of chunked MP4 renders to join losslessly")
    parser.add_argument("--out", type=Path, default=None, help="Output file path (chapters.txt or final-long.mp4)")
    args = parser.parse_args()

    if args.concat:
        if not args.out:
            print("Error: --out is required when using --concat.", file=sys.stderr)
            return 1
        return concat_parts(args.concat, args.out)

    if args.scenes:
        if not args.scenes.exists():
            print(f"Error: scenes file not found: {args.scenes}", file=sys.stderr)
            return 1
        return export_chapters(args.scenes, args.fps, args.out)

    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
