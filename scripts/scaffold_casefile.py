#!/usr/bin/env python3
"""
Copy the reusable Prism Casefile 2.5D investigative documentary templates into
a Remotion project so the AI agent NEVER has to rewrite evidence boards, red
yarn SVG physics, redacted document reveals, radar maps, or timelines per video.

Usage:
    python scripts/scaffold_casefile.py <target-remotion-src-dir>
"""

import argparse
import shutil
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Install the reusable Prism Casefile 2.5D mystery/investigation templates into a Remotion project's src/casefile directory."
    )
    parser.add_argument(
        "target_src_dir",
        help="Path to the Remotion project's src/ directory (creates src/casefile/).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing files in src/casefile/.",
    )
    args = parser.parse_args()

    skill_root = Path(__file__).resolve().parent.parent
    template_dir = skill_root / "templates" / "prism-casefile"
    if not template_dir.exists():
        print(f"ERROR: Template directory not found: {template_dir}", file=sys.stderr)
        return 1

    dest_dir = Path(args.target_src_dir).resolve() / "casefile"
    dest_dir.mkdir(parents=True, exist_ok=True)

    copied = []
    for src_file in sorted(template_dir.glob("*.ts*")):
        dst_file = dest_dir / src_file.name
        if dst_file.exists() and not args.force:
            continue
        shutil.copy2(src_file, dst_file)
        copied.append(src_file.name)

    print(f"Prism Casefile 2.5D engine ready at: {dest_dir}")
    print(f"Copied {len(copied)} file(s): {', '.join(copied) if copied else '(already up to date)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
