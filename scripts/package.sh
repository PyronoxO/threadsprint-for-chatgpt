#!/usr/bin/env zsh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
DIST_DIR="$ROOT_DIR/dist"
MANIFEST_FILE="$EXT_DIR/manifest.json"
VERSION="$(sed -n 's/.*"version":[[:space:]]*"\([^"]*\)".*/\1/p' "$MANIFEST_FILE" | head -n 1)"
LATEST_LINK="$DIST_DIR/threadsprint-firefox-latest.zip"

mkdir -p "$DIST_DIR"
rm -f "$DIST_DIR"/*.zip

cd "$EXT_DIR"
zip -r "$LATEST_LINK" . -x "*.DS_Store"

echo "Version:  $VERSION"
echo "Packaged: $LATEST_LINK"
