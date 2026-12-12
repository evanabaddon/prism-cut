#!/usr/bin/env python3
"""
Bandwidth-smart URL media & subtitle fetcher for Prism Cut (wraps yt-dlp).

Supports two-stage long-form clipping so you never have to download a 2-hour
4K video just to find one viral 45-second clip:
  Stage 1 (--subs-only): Fetch video metadata + auto/manual subtitles in seconds.
  Stage 2 (--section START-END): Download ONLY the chosen highlight window in HD.
"""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path


def ensure_yt_dlp() -> str:
    exe = shutil.which("yt-dlp")
    if not exe:
        print(
            "Error: 'yt-dlp' not found in PATH.\n"
            "Install it with:\n"
            "  pip install -U yt-dlp\n"
            "  # or on Windows: winget install yt-dlp.yt-dlp\n"
            "  # or on macOS:   brew install yt-dlp",
            file=sys.stderr,
        )
        raise SystemExit(1)
    return exe


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def base_ytdlp_flags() -> list[str]:
    flags = ["--no-playlist"]
    if shutil.which("node"):
        flags.extend(["--js-runtimes", "node", "--remote-components", "ejs:github"])
    return flags


def fetch_metadata(yt_dlp: str, url: str) -> dict:
    proc = run_cmd([yt_dlp, "--dump-single-json", *base_ytdlp_flags(), url])
    if proc.returncode != 0:
        raise RuntimeError(f"yt-dlp metadata fetch failed:\n{proc.stderr[-600:]}")
    raw = json.loads(proc.stdout)
    return {
        "id": raw.get("id"),
        "title": raw.get("title"),
        "uploader": raw.get("uploader"),
        "durationSec": raw.get("duration"),
        "width": raw.get("width"),
        "height": raw.get("height"),
        "webpageUrl": raw.get("webpage_url") or url,
        "chapters": raw.get("chapters") or [],
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fetch YouTube/podcast subtitles or specific HD clip sections via yt-dlp."
    )
    parser.add_argument("url", help="Video URL (YouTube, Twitch VOD, podcast, etc.)")
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("public/source"),
        help="Output directory (default: public/source)",
    )
    parser.add_argument(
        "--subs-only",
        action="store_true",
        help="Download only metadata JSON + subtitles (fast, ideal for Stage 1 viral scoring)",
    )
    parser.add_argument(
        "--audio-only",
        action="store_true",
        help="Download lightweight audio (m4a/mp3) for Whisper transcription when no subs exist",
    )
    parser.add_argument(
        "--section",
        type=str,
        default="",
        help="Download only a time range, e.g. '00:12:30-00:13:25' (uses yt-dlp --download-sections)",
    )
    parser.add_argument(
        "--sub-langs",
        type=str,
        default="id,en",
        help="Preferred subtitle languages comma-separated (default: id,en)",
    )
    parser.add_argument(
        "--max-height",
        type=int,
        default=1080,
        help="Maximum video height in pixels (default: 1080)",
    )
    parser.add_argument(
        "--filename",
        type=str,
        default="clip",
        help="Base output filename without extension (default: clip)",
    )
    args = parser.parse_args()

    yt_dlp = ensure_yt_dlp()
    args.out_dir.mkdir(parents=True, exist_ok=True)

    meta = fetch_metadata(yt_dlp, args.url)
    meta_path = args.out_dir / f"{args.filename}.meta.json"
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    out_template = str(args.out_dir / f"{args.filename}.%(ext)s")

    if args.subs_only:
        cmd = [
            yt_dlp,
            *base_ytdlp_flags(),
            "--skip-download",
            "--write-subs",
            "--write-auto-subs",
            "--sub-langs",
            args.sub_langs,
            "--sub-format",
            "srt/vtt/best",
            "--convert-subs",
            "srt",
            "--ignore-errors",
            "-o",
            out_template,
            args.url,
        ]
    elif args.audio_only:
        cmd = [
            yt_dlp,
            *base_ytdlp_flags(),
            "-f",
            "bestaudio[ext=m4a]/bestaudio",
            "-o",
            out_template,
            args.url,
        ]
    else:
        fmt = (
            f"bestvideo[vcodec^=avc1][height<={args.max_height}]+bestaudio[ext=m4a]/"
            f"bestvideo[height<={args.max_height}][ext=mp4]+bestaudio[ext=m4a]/"
            f"best[height<={args.max_height}][ext=mp4]/best"
        )
        cmd = [
            yt_dlp,
            *base_ytdlp_flags(),
            "-f",
            fmt,
            "--merge-output-format",
            "mp4",
            "-o",
            out_template,
        ]
        if args.section.strip():
            cmd.extend(
                [
                    "--download-sections",
                    f"*{args.section.strip()}",
                    "--force-keyframes-at-cuts",
                    "--postprocessor-args",
                    "ffmpeg:-fflags +genpts -avoid_negative_ts make_zero",
                ]
            )
        cmd.append(args.url)

    proc = run_cmd(cmd)
    if proc.returncode != 0:
        print(f"yt-dlp failed:\n{proc.stderr[-800:]}", file=sys.stderr)
        return proc.returncode

    created = sorted(
        str(p) for p in args.out_dir.glob(f"{args.filename}.*") if p.is_file()
    )
    print(
        json.dumps(
            {
                "status": "ok",
                "mode": "subs-only"
                if args.subs_only
                else ("audio-only" if args.audio_only else "video"),
                "section": args.section or None,
                "metadata": meta,
                "files": created,
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
