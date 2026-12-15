#!/usr/bin/env python3
"""
Bandwidth-smart URL media & subtitle fetcher for Prism Cut (wraps yt-dlp).

Supports two-stage long-form clipping so you never have to download a 2-hour
4K video just to find one viral 45-second clip:
  Stage 1 (--subs-only): Fetch video metadata + auto/manual subtitles in seconds.
  Stage 2 (--section START-END): Download ONLY the chosen highlight window in HD.

YouTube's "confirm you're not a bot" / HTTP 429 gates are retried with backoff. If they persist, export
PRISM_YTDLP_COOKIES_FROM_BROWSER=chrome (or firefox, safari, ...) or PRISM_YTDLP_COOKIES=/path/cookies.txt
to let yt-dlp use a signed-in session.
"""

import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
import time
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


def run_cmd(cmd: list[str], timeout_sec: float | None = None) -> subprocess.CompletedProcess:
    """Run in its own process group so a timeout also kills the ffmpeg that yt-dlp spawns."""
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        start_new_session=True,
    )
    try:
        out, err = proc.communicate(timeout=timeout_sec)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
        out, err = proc.communicate()
        err = f"{err}\nSTALLED: no result after {timeout_sec:.0f}s"
        return subprocess.CompletedProcess(cmd, 124, out, err)
    return subprocess.CompletedProcess(cmd, proc.returncode, out, err)


TRANSIENT_MARKERS = ("not a bot", "HTTP Error 429", "Too Many Requests", "STALLED:")
STEP_TIMEOUT_SEC = 180
DOWNLOAD_TIMEOUT_SEC = 900
RETRY_WAITS_SEC = (20, 60, 120)


def base_ytdlp_flags() -> list[str]:
    flags = ["--no-playlist", "--socket-timeout", "30"]
    if shutil.which("node"):
        flags.extend(["--js-runtimes", "node", "--remote-components", "ejs:github"])
    if os.environ.get("PRISM_YTDLP_COOKIES_FROM_BROWSER"):
        flags.extend(["--cookies-from-browser", os.environ["PRISM_YTDLP_COOKIES_FROM_BROWSER"]])
    elif os.environ.get("PRISM_YTDLP_COOKIES"):
        flags.extend(["--cookies", os.environ["PRISM_YTDLP_COOKIES"]])
    return flags


def is_transient(stderr: str) -> bool:
    return any(marker in stderr for marker in TRANSIENT_MARKERS)


def run_ytdlp(cmd: list[str], timeout_sec: float = STEP_TIMEOUT_SEC) -> subprocess.CompletedProcess:
    """yt-dlp with backoff on YouTube's bot check / rate limit / stalled streams, which come and go per request."""
    proc = run_cmd(cmd, timeout_sec)
    for wait in RETRY_WAITS_SEC:
        if proc.returncode == 0 or not is_transient(proc.stderr):
            break
        reason = "stalled" if "STALLED:" in proc.stderr else "hit YouTube's bot check / rate limit"
        print(f"yt-dlp {reason}; retrying in {wait}s", file=sys.stderr)
        time.sleep(wait)
        proc = run_cmd(cmd, timeout_sec)
    if proc.returncode != 0 and is_transient(proc.stderr) and not (
        os.environ.get("PRISM_YTDLP_COOKIES_FROM_BROWSER") or os.environ.get("PRISM_YTDLP_COOKIES")
    ):
        print(
            "YouTube keeps asking to confirm you're not a bot. Rerun with a signed-in session, e.g.\n"
            "  export PRISM_YTDLP_COOKIES_FROM_BROWSER=chrome   # or firefox, safari, brave, edge\n"
            "  export PRISM_YTDLP_COOKIES=/path/to/cookies.txt   # Netscape cookies file",
            file=sys.stderr,
        )
    return proc


def fetch_metadata(yt_dlp: str, url: str) -> dict:
    proc = run_ytdlp([yt_dlp, "--dump-single-json", *base_ytdlp_flags(), url])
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
        langs = [lang.strip() for lang in args.sub_langs.split(",") if lang.strip()]
        proc = None
        for lang in langs:
            proc = run_ytdlp([
                yt_dlp,
                *base_ytdlp_flags(),
                "--skip-download",
                "--write-subs",
                "--write-auto-subs",
                "--sub-langs",
                lang,
                "--sub-format",
                "srt/vtt/best",
                "--convert-subs",
                "srt",
                "-o",
                out_template,
                args.url,
            ])
            if any(args.out_dir.glob(f"{args.filename}.{lang}*.srt")):
                break
            if proc.returncode != 0:
                print(f"yt-dlp found no '{lang}' subtitles:\n{proc.stderr[-400:]}", file=sys.stderr)
        if proc is not None and proc.returncode != 0 and not any(args.out_dir.glob(f"{args.filename}.*.srt")):
            if is_transient(proc.stderr):
                return proc.returncode
        cmd = None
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
                    "--downloader-args",
                    "ffmpeg_i:-rw_timeout 30000000",
                    "--postprocessor-args",
                    "ffmpeg:-fflags +genpts -avoid_negative_ts make_zero",
                ]
            )
        cmd.append(args.url)

    if cmd is not None:
        for stale in args.out_dir.glob(f"{args.filename}.*.part"):
            stale.unlink()
        proc = run_ytdlp(cmd, DOWNLOAD_TIMEOUT_SEC)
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
