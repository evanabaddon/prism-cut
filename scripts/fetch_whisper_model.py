#!/usr/bin/env python3
"""
Download a whisper.cpp ggml model into prism-clips/_models, where prism.py looks for one.

The default, large-v3-turbo-q5_0 (547 MB), transcribes Indonesian far better than openai-whisper small and,
on a GPU build of whisper.cpp, faster. Any name from huggingface.co/ggerganov/whisper.cpp works
(small, medium-q5_0, large-v3-turbo, ...); only the default has a checksum to verify against.

Usage:
    python scripts/fetch_whisper_model.py
    python scripts/fetch_whisper_model.py --name small --out-dir ~/prism-clips/_models
"""

import argparse
import hashlib
import shutil
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main"
SHA1 = {"large-v3-turbo-q5_0": "e050f7970618a659205450ad97eb95a18d69c9ee"}


def sha1_of(path: Path) -> str:
    digest = hashlib.sha1()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(url: str, dest: Path) -> None:
    part = dest.with_name(dest.name + ".part")
    with urllib.request.urlopen(url, timeout=60) as resp, part.open("wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done, shown = 0, -1
        while chunk := resp.read(1 << 20):
            out.write(chunk)
            done += len(chunk)
            pct = done * 100 // total if total else -1
            if pct != shown and pct % 10 == 0:
                print(f"  {pct}% of {total >> 20} MB", flush=True)
                shown = pct
    part.replace(dest)


def main() -> int:
    parser = argparse.ArgumentParser(description="Download a whisper.cpp ggml model for transcribe.py / prism.py.")
    parser.add_argument("--name", default="large-v3-turbo-q5_0", help="Model name without ggml- / .bin (default: large-v3-turbo-q5_0)")
    parser.add_argument("--out-dir", type=Path, default=Path.cwd() / "prism-clips" / "_models",
                        help="Destination folder (default: ./prism-clips/_models, prism.py's default root)")
    args = parser.parse_args()

    dest = args.out_dir.expanduser() / f"ggml-{args.name}.bin"
    if dest.is_file():
        print(f"Already there: {dest}")
    else:
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = f"{BASE_URL}/ggml-{args.name}.bin"
        print(f"Downloading {url}")
        try:
            download(url, dest)
        except (urllib.error.URLError, OSError) as exc:
            print(f"ERROR: download failed: {exc}", file=sys.stderr)
            return 1
    expected = SHA1.get(args.name)
    if expected:
        actual = sha1_of(dest)
        if actual != expected:
            dest.unlink()
            print(f"ERROR: checksum mismatch for {dest.name} ({actual} != {expected}); deleted, run again", file=sys.stderr)
            return 1
        print("Checksum OK")
    if not shutil.which("whisper-cli"):
        print("Note: whisper-cli is not on PATH yet; install whisper.cpp so prism.py can use this model.")
    print(f"Model: {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
