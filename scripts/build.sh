#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
OUT_FILE="$DIST_DIR/zhihu-focus-1.0.0.xpi"

cd "$ROOT_DIR"

mkdir -p "$DIST_DIR"
rm -f "$OUT_FILE"

zip -r -9 "$OUT_FILE" manifest.json icons src -x "*.DS_Store"
unzip -t "$OUT_FILE"

echo "Built Firefox extension package: $OUT_FILE"
