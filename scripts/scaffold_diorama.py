#!/usr/bin/env python3
"""
Copy the reusable Prism Diorama 3D engine templates into a Remotion project so
the AI agent NEVER has to rewrite Three.js lighting, shaders, stages, or figure
code per video (saves ~90% output tokens per Short!).

Usage:
    python scripts/scaffold_diorama.py <target-remotion-src-dir>
"""

import argparse
import shutil
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Install the reusable Prism Diorama 3D engine into a Remotion project's src/diorama directory."
    )
    parser.add_argument(
        "target_src_dir",
        help="Path to the Remotion project's src/ directory (creates src/diorama/).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing files in src/diorama/.",
    )
    args = parser.parse_args()

    skill_root = Path(__file__).resolve().parent.parent
    template_dir = skill_root / "templates" / "prism-diorama"
    if not template_dir.exists():
        print(f"ERROR: Template directory not found: {template_dir}", file=sys.stderr)
        return 1

    dest_dir = Path(args.target_src_dir).resolve() / "diorama"
    dest_dir.mkdir(parents=True, exist_ok=True)

    copied = []
    for src_file in sorted(template_dir.glob("*.ts*")):
        dst_file = dest_dir / src_file.name
        if dst_file.exists() and not args.force:
            continue
        shutil.copy2(src_file, dst_file)
        copied.append(src_file.name)

    print(f"Prism Diorama 3D engine ready at: {dest_dir}")
    print(f"Copied {len(copied)} file(s): {', '.join(copied) if copied else '(already up to date)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
