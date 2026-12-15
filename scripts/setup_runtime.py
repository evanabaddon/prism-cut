#!/usr/bin/env python3
"""
Shared Single-Install Remotion + Three.js Runtime Manager for Prism Cut.

Eliminates redundant `npm install` calls across video projects!
- Installs Remotion 4 + Three.js + Chromium ONCE into a single shared runtime
  directory (default: `~/prism-clips/_runtime`).
- For every new video project, links `<project>/node_modules` directly to the
  shared runtime via a Windows directory junction (`mklink /J`) or POSIX symlink
  in <0.1 seconds with 0 MB extra disk space and 0 `npm install`.

Usage:
    # Check if shared runtime is ready
    python scripts/setup_runtime.py --status

    # Link a project (auto-initializes shared runtime ONCE if missing)
    python scripts/setup_runtime.py --link prism-clips/my-video/remotion-project

    # Initialize shared runtime explicitly (one-time)
    python scripts/setup_runtime.py --init
"""

import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
from pathlib import Path

DEFAULT_RUNTIME_DIR = Path.home() / "prism-clips" / "_runtime"

RUNTIME_PACKAGE_JSON = {
    "name": "prism-cut-shared-runtime",
    "version": "1.0.0",
    "private": True,
    "description": "Shared single-install Remotion 4 + Three.js runtime for all Prism Cut projects",
    "dependencies": {
        "@react-three/fiber": "^9.8.2",
        "@remotion/captions": "^4.0.0",
        "@remotion/cli": "^4.0.0",
        "@remotion/effects": "^4.0.0",
        "@remotion/google-fonts": "^4.0.0",
        "@remotion/media": "^4.0.0",
        "@remotion/three": "^4.0.0",
        "@remotion/transitions": "^4.0.0",
        "react": "^19.0.0",
        "react-dom": "^19.0.0",
        "remotion": "^4.0.0",
        "three": "^0.175.0",
        "zod": "^4.0.0",
    },
    "devDependencies": {
        "@types/react": "^19.0.0",
        "@types/three": "^0.175.0",
        "typescript": "^5.8.0",
    },
}


def is_runtime_ready(runtime_dir: Path) -> bool:
    nm = runtime_dir / "node_modules"
    return (nm / "remotion").exists() and (nm / "@remotion" / "cli").exists()


def read_package_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def required_zod_version(runtime_dir: Path) -> str | None:
    """Exact zod version the installed Remotion expects (pinned by @remotion/studio)."""
    studio = read_package_json(runtime_dir / "node_modules" / "@remotion" / "studio" / "package.json")
    return studio.get("dependencies", {}).get("zod")


def installed_zod_version(runtime_dir: Path) -> str | None:
    return read_package_json(runtime_dir / "node_modules" / "zod" / "package.json").get("version")


def sync_zod(runtime_dir: Path) -> int:
    """Pin zod to the exact version Remotion requires, silencing the 'Version mismatch' warning on every render."""
    required = required_zod_version(runtime_dir)
    if not required:
        print("WARN: could not read the zod version required by @remotion/studio; leaving zod as installed.", file=sys.stderr)
        return 0
    installed = installed_zod_version(runtime_dir)
    if installed == required:
        return 0
    print(f"Aligning zod {installed or '(missing)'} -> {required} (exact version required by Remotion) ...")
    npm_cmd = "npm.cmd" if platform.system() == "Windows" else "npm"
    proc = subprocess.run(
        [npm_cmd, "install", f"zod@{required}", "--save-exact", "--no-audit", "--no-fund"],
        cwd=str(runtime_dir),
    )
    if proc.returncode != 0:
        print(f"ERROR: npm install zod@{required} failed.", file=sys.stderr)
    return proc.returncode


def init_runtime(runtime_dir: Path) -> int:
    if is_runtime_ready(runtime_dir):
        print(f"Shared runtime already ready at: {runtime_dir}")
        return sync_zod(runtime_dir)

    runtime_dir.mkdir(parents=True, exist_ok=True)
    pkg_path = runtime_dir / "package.json"
    if not pkg_path.exists():
        pkg_path.write_text(json.dumps(RUNTIME_PACKAGE_JSON, indent=2) + "\n", encoding="utf-8")

    print(f"One-time setup: installing shared Remotion + Three.js runtime in {runtime_dir} ...")
    npm_cmd = "npm.cmd" if platform.system() == "Windows" else "npm"
    proc = subprocess.run([npm_cmd, "install", "--no-audit", "--no-fund"], cwd=str(runtime_dir))
    if proc.returncode != 0:
        print("ERROR: One-time npm install failed.", file=sys.stderr)
        return proc.returncode

    print(f"Shared runtime installed successfully at: {runtime_dir}")
    return sync_zod(runtime_dir)


def remove_existing_link_or_dir(target: Path) -> None:
    if not target.exists() and not target.is_symlink():
        return
    if platform.system() == "Windows":
        # Safely remove directory junction or symlink without deleting target contents!
        subprocess.run(["cmd", "/c", "rmdir", str(target)], check=False, capture_output=True)
        if target.exists():
            shutil.rmtree(target)
    else:
        if target.is_symlink():
            target.unlink()
        else:
            shutil.rmtree(target)


def link_project(project_dir: Path, runtime_dir: Path, force: bool = False) -> int:
    rc = init_runtime(runtime_dir)
    if rc != 0:
        return rc

    project_dir = project_dir.resolve()
    project_dir.mkdir(parents=True, exist_ok=True)
    target_nm = project_dir / "node_modules"
    source_nm = (runtime_dir / "node_modules").resolve()

    if target_nm.exists() or target_nm.is_symlink():
        if not force:
            # Check if it already points to our shared runtime
            try:
                if target_nm.resolve() == source_nm:
                    print(f"Already linked: {target_nm} -> {source_nm}")
                    return 0
            except OSError:
                pass
            print(
                f"Existing node_modules found at {target_nm}. Pass --force to replace with shared link."
            )
            return 0
        remove_existing_link_or_dir(target_nm)

    if platform.system() == "Windows":
        proc = subprocess.run(
            ["cmd", "/c", "mklink", "/J", str(target_nm), str(source_nm)],
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            print(f"ERROR creating Windows junction: {proc.stderr or proc.stdout}", file=sys.stderr)
            return proc.returncode
    else:
        os.symlink(source_nm, target_nm, target_is_directory=True)

    # Ensure minimal package.json & tsconfig.json exist for clean Remotion execution
    proj_pkg = project_dir / "package.json"
    if not proj_pkg.exists():
        proj_pkg.write_text(
            json.dumps(
                {
                    "name": project_dir.parent.name or "prism-video",
                    "version": "1.0.0",
                    "private": True,
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )

    print(f"Linked (0 MB, 0 npm install): {target_nm} -> {source_nm}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Manage Prism Cut's single-install shared Remotion + Three.js runtime."
    )
    parser.add_argument(
        "--runtime-dir",
        type=Path,
        default=DEFAULT_RUNTIME_DIR,
        help=f"Path to shared runtime directory (default: {DEFAULT_RUNTIME_DIR})",
    )
    parser.add_argument("--status", action="store_true", help="Check shared runtime readiness.")
    parser.add_argument("--init", action="store_true", help="Run one-time shared runtime install.")
    parser.add_argument("--link", type=Path, help="Link a Remotion project's node_modules to the shared runtime.")
    parser.add_argument("--force", action="store_true", help="Replace existing node_modules link/dir when linking.")
    args = parser.parse_args()

    runtime_dir = args.runtime_dir.expanduser().resolve()

    if args.status:
        ready = is_runtime_ready(runtime_dir)
        has_three = (runtime_dir / "node_modules" / "@remotion" / "three").exists()
        print(
            json.dumps(
                {
                    "runtimeDir": str(runtime_dir),
                    "ready": ready,
                    "hasThreeJs": has_three,
                    "nodeModules": str(runtime_dir / "node_modules"),
                    "zodInstalled": installed_zod_version(runtime_dir),
                    "zodRequired": required_zod_version(runtime_dir),
                },
                indent=2,
            )
        )
        return 0 if ready else 1

    if args.link:
        return link_project(args.link, runtime_dir, force=args.force)

    if args.init:
        return init_runtime(runtime_dir)

    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
