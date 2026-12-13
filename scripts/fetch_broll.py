#!/usr/bin/env python3
"""
YouTube / Online Footage B-Roll Section Fetcher & CFR Normalizer for Prism Cut
(Built for YouTube Long 16:9 & Documentary Shorts where the user supplies YouTube links to weave under their VO).

Downloads ONLY the requested short section via yt-dlp, strips audio (-an / muted),
normalizes to crisp 30fps CFR H.264 (1920x1080 default, or 1280x720 / 1080x1920),
resets PTS=0 for zero Remotion <OffthreadVideo> drift, and writes source credit metadata.

Examples:
  # Single clip (12-second muted 16:9 B-roll segment):
  python scripts/fetch_broll.py --url "https://youtu.be/VIDEO_ID" --section "00:01:15-00:01:27" \
    --name broll-01 --out-dir public/broll

  # Batch manifest JSON (array of {url, section, name, credit?}):
  python scripts/fetch_broll.py --manifest broll-links.json --out-dir public/broll --size 1920x1080
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True)


def fetch_title_and_uploader(url: str) -> tuple[str, str]:
    proc = run_cmd(
        [
            "yt-dlp",
            "--no-playlist",
            "--skip-download",
            "--print",
            "%(uploader)s|||%(title)s",
            url,
        ]
    )
    if proc.returncode == 0 and "|||" in proc.stdout:
        parts = proc.stdout.strip().splitlines()[-1].split("|||", 1)
        return parts[0].strip(), parts[1].strip()
    return "", ""


def fetch_one_broll(
    url: str,
    section: str,
    name: str,
    out_dir: Path,
    width: int,
    height: int,
    fps: int,
    credit_override: str = "",
) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    out_mp4 = out_dir / f"{name}.mp4"
    uploader, title = fetch_title_and_uploader(url)

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        raw_tpl = str(tmp_path / "raw.%(ext)s")
        dl_cmd = [
            "yt-dlp",
            "--no-playlist",
            "-f",
            "bv*[height<=1080][ext=mp4]/bv*[height<=1080]/b[height<=1080]/best",
            "--download-sections",
            f"*{section}",
            "--force-keyframes-at-cuts",
            "-o",
            raw_tpl,
            url,
        ]
        proc = run_cmd(dl_cmd)
        if proc.returncode != 0:
            raise RuntimeError(f"yt-dlp failed for {url} ({section}): {proc.stderr.strip()}")

        downloaded = [p for p in tmp_path.glob("raw.*") if p.suffix.lower() not in {".part", ".ytdl"}]
        if not downloaded:
            raise RuntimeError(f"No downloaded file found for {url}")
        raw_file = downloaded[0]

        # Normalize to muted 30fps CFR, exact target aspect (cover crop), PTS=0, faststart
        vf = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,"
            f"crop={width}:{height},fps={fps},setpts=PTS-STARTPTS"
        )
        ff_cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(raw_file),
            "-an",
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-g",
            str(fps),
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        proc_ff = run_cmd(ff_cmd)
        if proc_ff.returncode != 0:
            raise RuntimeError(f"FFmpeg normalize failed for {name}: {proc_ff.stderr.strip()}")

    # Probe exact normalized duration
    probe = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(out_mp4),
        ]
    )
    dur_sec = round(float(probe.stdout.strip() or 0.0), 3)
    credit = credit_override.strip() or (f"Footage: {uploader}" if uploader else "")

    return {
        "name": name,
        "videoSrc": f"broll/{name}.mp4",
        "path": str(out_mp4),
        "url": url,
        "section": section,
        "durationSec": dur_sec,
        "durationInFrames": int(round(dur_sec * fps)),
        "width": width,
        "height": height,
        "fps": fps,
        "uploader": uploader,
        "title": title,
        "sourceCredit": credit,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fetch short muted 30fps CFR B-roll sections from YouTube URLs for Prism Cut YouTube Long / Shorts."
    )
    parser.add_argument("--url", type=str, default="", help="Single YouTube/video URL")
    parser.add_argument("--section", type=str, default="00:00:05-00:00:17", help="Time window START-END (e.g. 00:01:12-00:01:24)")
    parser.add_argument("--name", type=str, default="broll-01", help="Output clip basename (without .mp4)")
    parser.add_argument("--credit", type=str, default="", help="Optional custom sourceCredit string")
    parser.add_argument(
        "--manifest",
        type=Path,
        default=None,
        help="Optional JSON file with list of {url, section, name, credit?} items for batch fetching",
    )
    parser.add_argument("--out-dir", type=Path, default=Path("public/broll"), help="Output directory (default: public/broll)")
    parser.add_argument("--size", type=str, default="1920x1080", help="Target WxH (default: 1920x1080; use 1280x720 or 1080x1920)")
    parser.add_argument("--fps", type=int, default=30, help="Target CFR FPS (default: 30)")
    args = parser.parse_args()

    if not shutil.which("yt-dlp"):
        print("Error: yt-dlp not found in PATH. Install with: pip install -U yt-dlp", file=sys.stderr)
        return 1
    if not shutil.which("ffmpeg"):
        print("Error: ffmpeg not found in PATH.", file=sys.stderr)
        return 1

    try:
        w_str, h_str = args.size.lower().split("x", 1)
        width, height = int(w_str), int(h_str)
    except ValueError:
        print(f"Error: invalid --size '{args.size}'. Expected WxH like 1920x1080.", file=sys.stderr)
        return 1

    jobs: list[dict] = []
    if args.manifest is not None:
        if not args.manifest.exists():
            print(f"Error: manifest file not found: {args.manifest}", file=sys.stderr)
            return 1
        raw = json.loads(args.manifest.read_text(encoding="utf-8"))
        if not isinstance(raw, list):
            print("Error: manifest JSON must be a list of {url, section, name} objects.", file=sys.stderr)
            return 1
        jobs = raw
    elif args.url.strip():
        jobs = [{"url": args.url.strip(), "section": args.section, "name": args.name, "credit": args.credit}]
    else:
        print("Error: provide --url or --manifest.", file=sys.stderr)
        return 1

    results = []
    for idx, job in enumerate(jobs, start=1):
        res = fetch_one_broll(
            url=str(job["url"]).strip(),
            section=str(job.get("section", "00:00:05-00:00:17")).strip(),
            name=str(job.get("name", f"broll-{idx:02d}")).strip(),
            out_dir=args.out_dir,
            width=width,
            height=height,
            fps=args.fps,
            credit_override=str(job.get("credit", "")),
        )
        results.append(res)

    manifest_out = args.out_dir / "broll-manifest.json"
    manifest_out.write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"status": "ok", "count": len(results), "manifest": str(manifest_out), "clips": results}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
