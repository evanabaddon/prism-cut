#!/usr/bin/env python3
"""
Copy the reusable Prism Clip engine (talking-head / podcast clip story + cover)
into a Remotion project so prism.py and the agent never hand-write a clip composition.

Usage:
    python scripts/scaffold_clip.py <target-remotion-src-dir>
"""

import argparse
import shutil
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Install the Prism Clip engine into src/clip/."
    )
    parser.add_argument("target_src_dir", help="Path to Remotion project src/ directory.")
    parser.add_argument("--force", action="store_true", help="Overwrite existing files.")
    args = parser.parse_args()

    skill_root = Path(__file__).resolve().parent.parent
    template_dir = skill_root / "templates" / "prism-clip"
    if not template_dir.exists():
        print(f"ERROR: Template directory not found: {template_dir}", file=sys.stderr)
        return 1

    dest_dir = Path(args.target_src_dir).resolve() / "clip"
    dest_dir.mkdir(parents=True, exist_ok=True)

    copied = []
    for src_file in sorted(template_dir.glob("*.ts*")):
        dst_file = dest_dir / src_file.name
        if dst_file.exists() and not args.force:
            continue
        shutil.copy2(src_file, dst_file)
        copied.append(src_file.name)

    print(f"Prism Clip engine ready at: {dest_dir}")
    print(f"Copied {len(copied)} file(s): {', '.join(copied) if copied else '(already up to date)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
