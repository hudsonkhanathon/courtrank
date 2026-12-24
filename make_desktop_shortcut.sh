#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
ASSETS_DIR="$ROOT_DIR/assets"
APP_BUNDLE="$ROOT_DIR/CourtRank.app"
APP_RESOURCES="$APP_BUNDLE/Contents/Resources"
INFO_PLIST="$APP_BUNDLE/Contents/Info.plist"
SWIFT_RENDERER="$ROOT_DIR/scripts/make_volleyball_icon.swift"

ICONS_ONLY=0
DESKTOP_DIR="${HOME}/Desktop"

usage() {
  cat <<'EOF'
Usage: ./make_desktop_shortcut.sh [options]

Generates a Karasuno volleyball icon (.png, .ico, .icns), embeds it into
CourtRank.app, and creates a Desktop shortcut with that icon.

Options:
  --icons-only         Generate icons and update CourtRank.app without creating a Desktop shortcut
  --desktop-dir <dir>  Override the Desktop folder (default: $HOME/Desktop)
  -h, --help           Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --icons-only)
      ICONS_ONLY=1
      shift
      ;;
    --desktop-dir)
      if [[ $# -lt 2 ]]; then
        echo "Missing path after --desktop-dir" >&2
        exit 1
      fi
      DESKTOP_DIR="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

mkdir -p "$ASSETS_DIR" "$APP_RESOURCES"

TMP_WORK="$(mktemp -d /tmp/courtrank-icon.XXXXXX)"
cleanup() {
  rm -rf "$TMP_WORK"
}
trap cleanup EXIT

PNG_MASTER="$ASSETS_DIR/volleyball.png"
ICNS_OUT="$ASSETS_DIR/volleyball.icns"
ICO_OUT="$ASSETS_DIR/volleyball.ico"

echo "1/4 Rendering Karasuno volleyball icon (1024x1024)..."
swift -module-cache-path /tmp/courtrank-swift-cache "$SWIFT_RENDERER" "$PNG_MASTER"

echo "2/4 Building macOS .icns icon set..."
PNG_DIR="$TMP_WORK/pngs"
mkdir -p "$PNG_DIR"
for sz in 16 32 48 64 128 256 512; do
  sips -z "$sz" "$sz" "$PNG_MASTER" --out "$PNG_DIR/${sz}.png" >/dev/null
done
cp "$PNG_MASTER" "$PNG_DIR/1024.png"

python3 - "$PNG_DIR" "$ICNS_OUT" <<'PY'
import os
import struct
import sys

png_dir = sys.argv[1]
out_path = sys.argv[2]

# Standard Apple .icns PNG icon types
chunks_spec = [
    (b"icp4", 16),
    (b"icp5", 32),
    (b"icp6", 64),
    (b"ic07", 128),
    (b"ic08", 256),
    (b"ic09", 512),
    (b"ic10", 1024),
    (b"ic11", 32),   # 16x16@2x
    (b"ic12", 64),   # 32x32@2x
    (b"ic13", 256),  # 128x128@2x
    (b"ic14", 512),  # 256x256@2x
]

cache = {}
chunks = []
for ostype, sz in chunks_spec:
    if sz not in cache:
        with open(os.path.join(png_dir, f"{sz}.png"), "rb") as f:
            cache[sz] = f.read()
    data = cache[sz]
    chunks.append(ostype + struct.pack(">I", 8 + len(data)) + data)

body = b"".join(chunks)
with open(out_path, "wb") as out:
    out.write(b"icns" + struct.pack(">I", 8 + len(body)) + body)
PY

echo "3/4 Building multi-resolution .ico icon..."
python3 - "$PNG_DIR" "$ICO_OUT" <<'PY'
import os
import struct
import sys

png_dir = sys.argv[1]
out_path = sys.argv[2]
sizes = [16, 32, 48, 64, 128, 256]

payloads = []
for sz in sizes:
    with open(os.path.join(png_dir, f"{sz}.png"), "rb") as f:
        payloads.append((sz, f.read()))

# ICONDIR: reserved(2)=0, type(2)=1 (ICO), count(2)
header = struct.pack("<HHH", 0, 1, len(payloads))
offset = 6 + 16 * len(payloads)
entries = []

for sz, data in payloads:
    dim = 0 if sz >= 256 else sz
    # width(1), height(1), colorCount(1)=0, reserved(1)=0, planes(2)=1, bitCount(2)=32, bytesInRes(4), imageOffset(4)
    entries.append(struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset))
    offset += len(data)

with open(out_path, "wb") as out:
    out.write(header)
    for entry in entries:
        out.write(entry)
    for _, data in payloads:
        out.write(data)
PY

echo "4/4 Embedding icon into CourtRank.app..."
cp "$ICNS_OUT" "$APP_RESOURCES/CourtRank.icns"
if ! grep -q "<key>CFBundleIconFile</key>" "$INFO_PLIST"; then
  python3 - "$INFO_PLIST" <<'PY'
import sys

plist_path = sys.argv[1]
with open(plist_path, "r", encoding="utf-8") as f:
    text = f.read()

target = "<key>CFBundleExecutable</key>"
if target in text:
    text = text.replace(
        target,
        "<key>CFBundleIconFile</key>\n  <string>CourtRank</string>\n  " + target,
        1,
    )
    with open(plist_path, "w", encoding="utf-8") as f:
        f.write(text)
PY
fi

touch "$APP_BUNDLE"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP_BUNDLE" 2>/dev/null || true

if [[ "$ICONS_ONLY" -eq 0 ]]; then
  if [[ ! -d "$DESKTOP_DIR" ]]; then
    echo "Desktop directory not found: $DESKTOP_DIR" >&2
    exit 1
  fi
  SHORTCUT_PATH="$DESKTOP_DIR/CourtRank.app"
  ln -sfn "$APP_BUNDLE" "$SHORTCUT_PATH"
  echo "Shortcut installed: $SHORTCUT_PATH -> $APP_BUNDLE"
fi

echo "Done! Generated icons:"
echo "  ICO:  $ICO_OUT"
echo "  ICNS: $ICNS_OUT"
echo "  PNG:  $PNG_MASTER"
echo "  APP:  $APP_BUNDLE"
