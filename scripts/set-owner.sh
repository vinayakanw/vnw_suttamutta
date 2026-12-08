#!/usr/bin/env bash
# Replace the OWNER placeholder with your GitHub username everywhere (CODEOWNERS, URLs, badges).
# Usage: bash scripts/set-owner.sh your-github-username
set -euo pipefail
[ $# -eq 1 ] || { echo "usage: bash scripts/set-owner.sh <github-username>"; exit 1; }
[[ "$1" =~ ^[A-Za-z0-9-]+$ ]] || { echo "invalid GitHub username"; exit 1; }
cd "$(dirname "$0")/.."
files=$(grep -rIl "OWNER" . --exclude-dir=node_modules --exclude-dir=.git --exclude="set-owner.sh" || true)
[ -n "$files" ] || { echo "nothing to replace"; exit 0; }
echo "$files" | while read -r f; do sed -i.bak "s/OWNER/$1/g" "$f" && rm -f "$f.bak"; done
echo "Replaced OWNER with $1 in $(echo "$files" | wc -l | tr -d ' ') files."
