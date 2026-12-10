#!/usr/bin/env bash
set -euo pipefail

# Install or update Prism Cut for Antigravity, Claude Code, Cursor, Codex, or current project.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/evanabaddon/prism-cut/main/install.sh | bash -s -- --target claude

REPO_URL="https://github.com/evanabaddon/prism-cut.git"
TARGET="antigravity"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target|-t)
      TARGET="${2:-antigravity}"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

case "$TARGET" in
  antigravity) DEST="$HOME/.gemini/config/skills/prism-cut" ;;
  claude)      DEST="$HOME/.claude/skills/prism-cut" ;;
  cursor)      DEST="$HOME/.cursor/skills/prism-cut" ;;
  codex)       DEST="$HOME/.codex/skills/prism-cut" ;;
  project)     DEST="$(pwd)/.agents/skills/prism-cut" ;;
  *)
    echo "Unknown target: $TARGET (expected: antigravity, claude, cursor, codex, project)" >&2
    exit 1
    ;;
esac

if [[ -d "$DEST/.git" ]]; then
  echo "Updating Prism Cut in $DEST..."
  git -C "$DEST" pull --ff-only
else
  mkdir -p "$(dirname "$DEST")"
  echo "Installing Prism Cut for '$TARGET' -> $DEST..."
  git clone --depth 1 "$REPO_URL" "$DEST"
fi

echo "Done! Prism Cut is ready at: $DEST"
