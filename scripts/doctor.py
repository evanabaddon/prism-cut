#!/usr/bin/env python3
"""
Check (and with --install, fix) everything Prism Cut needs on macOS, Linux or Windows.

Required for every workflow: Python 3.10+, Node.js 18+ with npx, FFmpeg + FFprobe.
Clips (Workflow A/B): a transcriber (whisper.cpp + a ggml model, or openai-whisper), yt-dlp for URLs,
OpenCV < 5 for face-tracked crops and the QA face check. Faceless (Workflow C): edge-tts for free voices.

--install pip-installs the Python packages into the interpreter that runs prism.py (or, when that Python is
externally managed (PEP 668), into a new prism-clips/_venv) and downloads the whisper.cpp turbo model when
whisper-cli is installed. System tools (FFmpeg, Node, whisper.cpp) need the OS package manager: their commands
are printed.

Usage:
    python scripts/doctor.py
    python scripts/doctor.py --install
    python scripts/doctor.py --json
"""

import argparse
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
OS = {"Darwin": "mac", "Windows": "windows"}.get(platform.system(), "linux")


def run(cmd: list[str], timeout: int = 60) -> subprocess.CompletedProcess | None:
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except (OSError, subprocess.TimeoutExpired):
        return None


def version_of(cmd: list[str]) -> str | None:
    proc = run(cmd)
    if proc is None or proc.returncode != 0:
        return None
    match = re.search(r"\d+(\.\d+)+", proc.stdout + proc.stderr)
    return match.group() if match else "?"


def python_has(python: str, code: str) -> str | None:
    proc = run([python, "-c", code])
    return proc.stdout.strip() if proc is not None and proc.returncode == 0 else None


def system_fix(mac: str, linux: str, windows: str) -> str:
    return {"mac": mac, "linux": linux, "windows": windows}[OS]


def checks(python: str, root: Path) -> list[dict]:
    managed = externally_managed(python)

    def pip(spec: str) -> str:
        if managed:
            return f'"{python}" "{SCRIPTS / "doctor.py"}" --install   (this Python is externally managed: installs into {root / "_venv"})'
        return f'"{python}" -m pip install {spec}'

    found: list[dict] = []

    def add(name: str, need: str, ok: bool, detail: str, fix: str = "", pip_pkg: str = "") -> None:
        found.append({"name": name, "need": need, "ok": ok, "detail": detail, "fix": "" if ok else fix, "pip": pip_pkg})

    py_ver = python_has(python, "import sys; print('%d.%d.%d' % sys.version_info[:3])")
    py_ok = bool(py_ver) and tuple(int(x) for x in py_ver.split(".")[:2]) >= (3, 10)
    add("Python 3.10+", "required", py_ok, f"{python} {py_ver or 'not runnable'}",
        system_fix("brew install python", "sudo apt install python3 python3-venv", "winget install Python.Python.3.12"))

    node = version_of(["node", "--version"])
    add("Node.js 18+ and npx", "required", bool(node) and int(node.split(".")[0]) >= 18 and bool(shutil.which("npx")),
        f"node {node or 'missing'}, npx {'found' if shutil.which('npx') else 'missing'}",
        system_fix("brew install node", "install Node 18+ from https://nodejs.org (or nodesource)", "winget install OpenJS.NodeJS.LTS"))

    ffmpeg, ffprobe = version_of(["ffmpeg", "-version"]), version_of(["ffprobe", "-version"])
    add("FFmpeg + FFprobe", "required", bool(ffmpeg and ffprobe), f"ffmpeg {ffmpeg or 'missing'}, ffprobe {ffprobe or 'missing'}",
        system_fix("brew install ffmpeg", "sudo apt install ffmpeg", "winget install Gyan.FFmpeg"))

    models = sorted((root / "_models").glob("ggml-*.bin")) if (root / "_models").is_dir() else []
    env_model = os.environ.get("WHISPER_CPP_MODEL")
    cli = shutil.which("whisper-cli")
    model = Path(env_model) if env_model and Path(env_model).is_file() else (models[0] if models else None)
    cpp_ok = bool(cli and model)
    add("whisper.cpp + model (best captions)", "clips", cpp_ok,
        f"whisper-cli {'found' if cli else 'missing'}, model {model.name if model else 'missing'}",
        (f'"{python}" "{SCRIPTS / "fetch_whisper_model.py"}" --out-dir "{root / "_models"}"' if cli else system_fix(
            "brew install whisper-cpp",
            "build it: git clone https://github.com/ggml-org/whisper.cpp && cmake -B build && cmake --build build -j "
            "--config Release, then put build/bin on PATH",
            "download whisper-bin-x64.zip from https://github.com/ggml-org/whisper.cpp/releases and put it on PATH",
        )))
    openai = shutil.which("whisper")
    add("openai-whisper (fallback transcriber)", "clips", bool(openai), "whisper CLI " + ("found" if openai else "missing"),
        "pipx install openai-whisper")

    ytdlp = version_of(["yt-dlp", "--version"]) or python_has(python, "import yt_dlp.version as v; print(v.__version__)")
    add("yt-dlp", "URL clips", bool(ytdlp), f"yt-dlp {ytdlp or 'missing'}", pip("-U yt-dlp"), "yt-dlp")

    cv = python_has(python, "import cv2; print(cv2.__version__ if hasattr(cv2, 'CascadeClassifier') else 'no-cascades')")
    add("OpenCV < 5", "face-track crops, QA face check", bool(cv) and cv != "no-cascades",
        f"cv2 {cv or 'missing'}" + (" (OpenCV 5 dropped the Haar cascades)" if cv == "no-cascades" else ""),
        pip('"opencv-python-headless<5"'), "opencv-python-headless<5")

    edge = shutil.which("edge-tts") or python_has(python, "import edge_tts; print('ok')")
    add("edge-tts", "faceless voices", bool(edge), "edge-tts " + ("found" if edge else "missing"), pip("-U edge-tts"), "edge-tts")
    return found


def externally_managed(python: str) -> bool:
    proc = run([python, "-c", "import sys, sysconfig, pathlib; "
                "print(sys.prefix == sys.base_prefix and "
                "(pathlib.Path(sysconfig.get_path('stdlib')) / 'EXTERNALLY-MANAGED').exists())"])
    return proc is not None and proc.stdout.strip() == "True"


def trusted_venv(venv: Path) -> bool:
    """A real venv owned by this user: never run an interpreter someone else dropped into the folder."""
    if not (venv / "pyvenv.cfg").is_file():
        return False
    return os.name == "nt" or venv.stat().st_uid == os.getuid()


def install(python: str, root: Path, found: list[dict]) -> tuple[str, list[str]]:
    """pip-install what is missing (into prism-clips/_venv when the Python is externally managed) and fetch the
    whisper.cpp model when whisper-cli is there. Returns the Python to run prism.py with, and failures."""
    failed: list[str] = []
    packages = [c["pip"] for c in found if not c["ok"] and c["pip"]]
    if packages and externally_managed(python):
        venv = root / "_venv"
        venv_python = venv / ("Scripts/python.exe" if OS == "windows" else "bin/python")
        if venv_python.is_file() and not trusted_venv(venv):
            failed.append(f"{venv} exists but is not a venv owned by you: remove it or pick another --root")
            return python, failed
        if not venv_python.is_file():
            print(f"{python} is externally managed (PEP 668): creating {venv}")
            root.mkdir(parents=True, exist_ok=True)
            proc = run([python, "-m", "venv", "--system-site-packages", str(venv)], timeout=300)
            if proc is None or proc.returncode != 0:
                failed.append(f"venv {venv}: {(proc.stderr if proc else 'could not run')[-300:]}")
                return python, failed
        python = str(venv_python)
    for package in packages:
        print(f"Installing {package} ...")
        proc = run([python, "-m", "pip", "install", "-U", package], timeout=900)
        if proc is None or proc.returncode != 0:
            failed.append(f"pip install {package}: {(proc.stderr if proc else 'could not run')[-300:]}")
    model_check = next(c for c in found if c["name"].startswith("whisper.cpp"))
    if not model_check["ok"] and shutil.which("whisper-cli"):
        proc = subprocess.run([python, str(SCRIPTS / "fetch_whisper_model.py"), "--out-dir", str(root / "_models")])
        if proc.returncode != 0:
            failed.append("fetch_whisper_model.py failed")
    return python, failed


def report(found: list[dict], python: str) -> None:
    for c in found:
        mark = "OK  " if c["ok"] else ("MISS" if c["need"] == "required" else "--  ")
        print(f"[{mark}] {c['name']:<38} {c['detail']}  ({c['need']})")
        if c["fix"]:
            print(f"         fix: {c['fix']}")
    transcriber = any(c["ok"] for c in found if "whisper" in c["name"])
    if not transcriber:
        print("Clips need one transcriber: whisper.cpp + model (recommended) or openai-whisper.")
    print(f"Run prism.py with: {python}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Check (and optionally install) Prism Cut's dependencies.")
    parser.add_argument("--root", type=Path,
                        help="Projects root, where _models and _venv live (default: ./prism-clips; its _venv is only "
                             "used when --root is given)")
    parser.add_argument("--python", default=sys.executable, help="Python that runs prism.py (default: this one)")
    parser.add_argument("--install", action="store_true",
                        help="pip-install missing Python packages and fetch the whisper.cpp model")
    parser.add_argument("--json", action="store_true", help="Print the checks as JSON")
    args = parser.parse_args()

    root = (args.root or Path.cwd() / "prism-clips").expanduser().resolve()
    python = args.python
    venv_python = root / "_venv" / ("Scripts/python.exe" if OS == "windows" else "bin/python")
    if args.root and args.python == sys.executable and trusted_venv(root / "_venv") and venv_python.is_file() \
            and externally_managed(python):
        python = str(venv_python)
    found = checks(python, root)
    failed: list[str] = []
    if args.install:
        python, failed = install(python, root, found)
        found = checks(python, root)
    if args.json:
        print(json.dumps({"os": OS, "python": python, "checks": found, "installFailures": failed}, indent=2))
    else:
        report(found, python)
        for failure in failed:
            print(f"ERROR: {failure}", file=sys.stderr)
    required_ok = all(c["ok"] for c in found if c["need"] == "required")
    return 0 if required_ok and not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
