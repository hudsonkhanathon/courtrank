#!/usr/bin/env bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
CARGO_MANIFEST="$ROOT_DIR/rust-core/Cargo.toml"
RELEASE_BIN="$ROOT_DIR/rust-core/target/release/courtrank-core"
BIN_DIR="$ROOT_DIR/bin"
CORE_BIN="$BIN_DIR/courtrank-core"
APP_BUNDLE="$ROOT_DIR/CourtRank.app"
APP_MACOS="$APP_BUNDLE/Contents/MacOS"
APP_CORE_BIN="$APP_MACOS/courtrank-core"
DESKTOP_SRC="$ROOT_DIR/desktop/macos/CourtRankDesktop.swift"
DESKTOP_BIN="$APP_MACOS/CourtRankDesktop"
ICON_SRC="$ROOT_DIR/scripts/make_volleyball_icon.swift"
ICON_ICNS="$ROOT_DIR/assets/volleyball.icns"
PID_FILE="$ROOT_DIR/.courtrank_live.pid"
URL_FILE="$ROOT_DIR/.courtrank_live.url"
LOG_FILE="$ROOT_DIR/.courtrank_live.log"

MODE="watch"
PORT="8765"
PORT_EXPLICIT=0
ACTIVE_PORT="8765"
DATA_FILE=""

usage() {
  cat <<'EOF'
Usage: ./live_updater.sh [mode] [options]

Centralized live updater for CourtRank: syncs binaries, watches code and state
files, and keeps Desktop + Browser clients synchronized back and forth via SSE.

Modes:
  --watch              Start centralized live server + watch Rust/Swift/Icon sources (default)
  --sync               Build Rust/Swift/Icon outputs, update binaries, restart live server if active
  --sync-if-needed     Rebuild only when Rust/Swift/Icon sources are newer than binaries
  --status             Query live status from running CourtRank core (/api/live/status)
  --self-test          Run automated end-to-end bidirectional SSE/disk/CSS/JS live tests

Options:
  --port <port>        Server port (default: 8765)
  --data-file <path>   Override league state JSON file path
  -h, --help           Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --watch)
      MODE="watch"
      shift
      ;;
    --sync)
      MODE="sync"
      shift
      ;;
    --sync-if-needed)
      MODE="sync-if-needed"
      shift
      ;;
    --status)
      MODE="status"
      shift
      ;;
    --self-test)
      MODE="self-test"
      shift
      ;;
    --port)
      PORT="${2:-8765}"
      PORT_EXPLICIT=1
      ACTIVE_PORT="$PORT"
      shift 2
      ;;
    --data-file)
      DATA_FILE="${2:-}"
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

atomic_install() {
  local src="$1"
  local dst="$2"
  local dst_dir
  dst_dir="$(dirname "$dst")"
  mkdir -p "$dst_dir"
  local tmp="${dst}.tmp.$$"
  cp "$src" "$tmp"
  chmod +x "$tmp"
  mv -f "$tmp" "$dst"
}

need_build_sync() {
  if [[ ! -x "$CORE_BIN" || ! -x "$APP_CORE_BIN" || ! -x "$DESKTOP_BIN" ]]; then
    return 0
  fi
  if [[ "$DESKTOP_SRC" -nt "$DESKTOP_BIN" ]]; then
    return 0
  fi
  if [[ "$ICON_SRC" -nt "$ICON_ICNS" ]]; then
    return 0
  fi
  local rs_file
  for rs_file in "$ROOT_DIR"/rust-core/src/*.rs "$ROOT_DIR"/rust-core/data/*.json; do
    [[ -e "$rs_file" ]] || continue
    if [[ "$rs_file" -nt "$CORE_BIN" ]]; then
      return 0
    fi
  done
  return 1
}

run_sync() {
  echo "[live-updater] Building Rust Core (release)..."
  cargo build --release --manifest-path "$CARGO_MANIFEST"
  atomic_install "$RELEASE_BIN" "$CORE_BIN"
  atomic_install "$RELEASE_BIN" "$APP_CORE_BIN"

  if [[ ! -x "$DESKTOP_BIN" || "$DESKTOP_SRC" -nt "$DESKTOP_BIN" ]]; then
    echo "[live-updater] Compiling native macOS CourtRankDesktop wrapper..."
    mkdir -p "$APP_MACOS"
    local tmp_swift="${DESKTOP_BIN}.tmp.$$"
    swiftc -O -module-cache-path /tmp/courtrank-swift-cache \
      -framework Cocoa -framework WebKit \
      "$DESKTOP_SRC" -o "$tmp_swift"
    chmod +x "$tmp_swift"
    mv -f "$tmp_swift" "$DESKTOP_BIN"
  fi

  if [[ -f "$ROOT_DIR/make_desktop_shortcut.sh" && ( ! -f "$ICON_ICNS" || "$ICON_SRC" -nt "$ICON_ICNS" ) ]]; then
    echo "[live-updater] Refreshing volleyball icons..."
    "$ROOT_DIR/make_desktop_shortcut.sh" --icons-only >/dev/null
  fi

  touch "$APP_BUNDLE"
  echo "[live-updater] Sync complete: bin/courtrank-core & CourtRank.app up to date."
}

snapshot_watch_sig() {
  python3 - "$ROOT_DIR" <<'PY'
import glob, os, sys

root = sys.argv[1]
patterns = [
    os.path.join(root, "rust-core", "src", "*.rs"),
    os.path.join(root, "rust-core", "data", "*.json"),
    os.path.join(root, "desktop", "macos", "CourtRankDesktop.swift"),
    os.path.join(root, "scripts", "make_volleyball_icon.swift"),
]
files = []
for p in patterns:
    files.extend(glob.glob(p))
parts = []
for f in sorted(set(files)):
    try:
        st = os.stat(f)
        parts.append(f"{os.path.basename(f)}:{int(st.st_mtime_ns)}:{st.st_size}")
    except OSError:
        pass
print("|".join(parts))
PY
}

stop_pid_if_courtrank() {
  local pid="$1"
  [[ -n "$pid" ]] || return 0
  if ! kill -0 "$pid" 2>/dev/null; then
    return 0
  fi
  local comm
  comm="$(ps -p "$pid" -o comm= 2>/dev/null || true)"
  if [[ "$comm" == *"courtrank-core"* ]]; then
    echo "[live-updater] Stopping existing courtrank-core (PID $pid)..."
    kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 15); do
      if ! kill -0 "$pid" 2>/dev/null; then
        return 0
      fi
      sleep 0.1
    done
    kill -9 "$pid" 2>/dev/null || true
  fi
}

prepare_port() {
  if [[ -f "$PID_FILE" ]]; then
    local old_pid
    old_pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    stop_pid_if_courtrank "$old_pid"
    rm -f "$PID_FILE" "$URL_FILE"
  fi

  local probe_pid=""
  probe_pid="$(python3 - "$PORT" <<'PY' 2>/dev/null || true
import json, sys, urllib.request
port = sys.argv[1]
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/live/status", timeout=0.4) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        pid = data.get("metrics", {}).get("pid")
        if pid:
            print(int(pid))
except Exception:
    pass
PY
)"
  if [[ -n "$probe_pid" ]]; then
    stop_pid_if_courtrank "$probe_pid"
  fi

  local resolved
  resolved="$(python3 - "$PORT" <<'PY'
import socket, sys

base = int(sys.argv[1])

def is_free(p):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(("127.0.0.1", p))
        return True
    except OSError:
        return False
    finally:
        s.close()

if is_free(base):
    print(base)
else:
    chosen = base
    for cand in range(base + 1, base + 21):
        if is_free(cand):
            chosen = cand
            break
    print(chosen)
PY
)"
  ACTIVE_PORT="$resolved"
  if [[ "$ACTIVE_PORT" != "$PORT" ]]; then
    echo "[live-updater] Port $PORT is in use by another process; using http://127.0.0.1:$ACTIVE_PORT instead." >&2
  fi
}

start_central_server() {
  prepare_port
  local args=("--port" "$ACTIVE_PORT" "--dev-dir" "$ROOT_DIR")
  if [[ -n "$DATA_FILE" ]]; then
    args+=("--data-file" "$DATA_FILE")
  fi
  : > "$LOG_FILE"
  "$CORE_BIN" "${args[@]}" >"$LOG_FILE" 2>&1 &
  SERVER_PID=$!

  local ready=0
  for _ in $(seq 1 30); do
    if grep -q "COURTRANK_READY " "$LOG_FILE" 2>/dev/null; then
      ready=1
      break
    fi
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then
      break
    fi
    sleep 0.1
  done

  if [[ "$ready" -eq 0 ]]; then
    echo "[live-updater] Failed starting courtrank-core on port $ACTIVE_PORT:" >&2
    cat "$LOG_FILE" >&2 || true
    rm -f "$PID_FILE" "$URL_FILE"
    SERVER_PID=""
    return 1
  fi

  echo "$SERVER_PID" > "$PID_FILE"
  echo "http://127.0.0.1:$ACTIVE_PORT" > "$URL_FILE"
  echo "[live-updater] Centralized Rust server started (PID $SERVER_PID) on http://127.0.0.1:$ACTIVE_PORT"
}

stop_central_server() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -f "$PID_FILE" "$URL_FILE" "$LOG_FILE"
}

run_watch() {
  if need_build_sync; then
    run_sync
  fi

  SERVER_PID=""
  trap 'stop_central_server; exit 0' INT TERM EXIT
  start_central_server || exit 1

  echo "[live-updater] Watching HTML/CSS/JS (instant <400ms via Rust SSE) + Rust/Swift/Icon sources..."
  local last_sig
  last_sig="$(snapshot_watch_sig)"

  while true; do
    sleep 1
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "[live-updater] Server exited unexpectedly; attempting clean restart..." >&2
      start_central_server || exit 1
      continue
    fi
    local cur_sig
    cur_sig="$(snapshot_watch_sig)"
    if [[ "$cur_sig" != "$last_sig" ]]; then
      echo "[live-updater] Detected Rust/Swift/Icon change — rebuilding and cycling server..."
      last_sig="$cur_sig"
      if run_sync; then
        stop_central_server
        start_central_server || exit 1
      else
        echo "[live-updater] Build failed; keeping previous server alive." >&2
      fi
    fi
  done
}

run_status() {
  local target_base="http://127.0.0.1:$PORT"
  if [[ "$PORT_EXPLICIT" -eq 0 && -f "$URL_FILE" ]]; then
    local saved_url
    saved_url="$(cat "$URL_FILE" 2>/dev/null | tr -d '[:space:]' || true)"
    if [[ -n "$saved_url" ]]; then
      target_base="$saved_url"
    fi
  fi
  python3 - "$target_base" <<'PY'
import json, sys, urllib.request

base = sys.argv[1].rstrip("/")
url = f"{base}/api/live/status"
try:
    with urllib.request.urlopen(url, timeout=2.0) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except Exception as exc:
    print(f"CourtRank live server not reachable on {url}: {exc}", file=sys.stderr)
    sys.exit(1)

metrics = data.get("metrics", {})
print("CourtRank Centralized Live Status")
print(f"  Server ID:    {data.get('serverId')}")
print(f"  State Rev:    {data.get('stateRev')}")
print(f"  Asset Rev:    {data.get('assetRev')}")
print(f"  Subscribers:  {data.get('subscribers')}")
print(f"  Dev Mode:     {data.get('devMode')} ({data.get('devDir') or 'embedded'})")
print(f"  State File:   {data.get('dataPath')}")
print(f"  Rust RSS:     {metrics.get('rssMb')} MB (PID {metrics.get('pid')})")
PY
}

run_self_test() {
  if [[ ! -x "$CORE_BIN" ]]; then
    run_sync
  fi
  local tmp_dir
  tmp_dir="$(mktemp -d /tmp/courtrank-live-test.XXXXXX)"
  local tmp_dev="$tmp_dir/dev"
  local tmp_data="$tmp_dir/state.json"
  local tmp_log="$tmp_dir/server.log"
  mkdir -p "$tmp_dev/css" "$tmp_dev/js"
  cp "$ROOT_DIR/index.html" "$tmp_dev/index.html"
  cp "$ROOT_DIR/css/styles.css" "$tmp_dev/css/styles.css"
  cp "$ROOT_DIR/js/app.js" "$tmp_dev/js/app.js"

  "$CORE_BIN" --port 0 --dev-dir "$tmp_dev" --data-file "$tmp_data" >"$tmp_log" 2>&1 &
  SELF_TEST_PID=$!
  SELF_TEST_DIR="$tmp_dir"
  cleanup_test() {
    if [[ -n "${SELF_TEST_PID:-}" ]]; then
      kill "$SELF_TEST_PID" 2>/dev/null || true
      wait "$SELF_TEST_PID" 2>/dev/null || true
    fi
    if [[ -n "${SELF_TEST_DIR:-}" ]]; then
      rm -rf "$SELF_TEST_DIR"
    fi
  }
  trap cleanup_test EXIT

  local base_url=""
  for _ in $(seq 1 50); do
    if grep -q "COURTRANK_READY " "$tmp_log" 2>/dev/null; then
      base_url="$(grep "COURTRANK_READY " "$tmp_log" | head -n1 | sed 's/^COURTRANK_READY //')"
      break
    fi
    sleep 0.1
  done

  if [[ -z "$base_url" ]]; then
    cat "$tmp_log" >&2
    exit 1
  fi

  python3 - "$base_url" "$tmp_dev" "$tmp_data" <<'PY'
import json
import os
import sys
import time
import urllib.request

base_url, tmp_dev, tmp_data = sys.argv[1], sys.argv[2], sys.argv[3]

def get_json(path):
    with urllib.request.urlopen(base_url + path, timeout=3.0) as r:
        assert r.status == 200, f"GET {path} -> {r.status}"
        return json.loads(r.read().decode("utf-8"))

def post_json(path, body):
    req = urllib.request.Request(
        base_url + path,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=3.0) as r:
        assert r.status == 200, f"POST {path} -> {r.status}"
        return json.loads(r.read().decode("utf-8"))

def read_event(sse_resp, expected_event, timeout=5.0, predicate=None):
    deadline = time.time() + timeout
    cur_event = "message"
    cur_data = []
    while time.time() < deadline:
        line_bytes = sse_resp.readline()
        if not line_bytes:
            break
        line = line_bytes.decode("utf-8", errors="replace").rstrip("\r\n")
        if line == "":
            if cur_data:
                raw = "\n".join(cur_data)
                payload = json.loads(raw)
                if cur_event == expected_event and (predicate is None or predicate(payload)):
                    return payload
            cur_event = "message"
            cur_data = []
            continue
        if line.startswith(":"):
            continue
        if line.startswith("event:"):
            cur_event = line.split(":", 1)[1].strip()
        elif line.startswith("data:"):
            cur_data.append(line.split(":", 1)[1].strip())
    raise AssertionError(f"Timed out waiting for SSE event '{expected_event}'")

health = get_json("/api/health")
assert health.get("ok") is True and health.get("devMode") is True, health

status = get_json("/api/live/status")
assert status.get("ok") is True and status.get("devMode") is True, status

sse_req = urllib.request.Request(base_url + "/api/events")
sse = urllib.request.urlopen(sse_req, timeout=8.0)

# 1. hello
hello = read_event(sse, "hello")
assert hello.get("serverId") == health.get("serverId"), hello
assert hello.get("devMode") is True, hello

# 2. API mutation triggers state event with source=api
res = post_json("/api/state/settings", {"theme": "dark"})
assert res.get("ok") is True
ev_api = read_event(sse, "state", predicate=lambda p: p.get("source") == "api")
assert ev_api["rev"] >= 2, ev_api

# 3. Direct disk edit triggers state event with source=disk
time.sleep(0.05)
with open(tmp_data, "r", encoding="utf-8") as f:
    disk_state = json.load(f)
disk_state["theme"] = "light"
tmp_write = tmp_data + ".ext_tmp"
with open(tmp_write, "w", encoding="utf-8") as f:
    json.dump(disk_state, f)
os.replace(tmp_write, tmp_data)

ev_disk = read_event(sse, "state", predicate=lambda p: p.get("source") == "disk")
assert ev_disk["rev"] > ev_api["rev"], ev_disk
latest_state = get_json("/api/state")
assert latest_state["state"]["theme"] == "light", latest_state["state"].get("theme")

# 4. CSS edit triggers asset kind=css
with open(os.path.join(tmp_dev, "css", "styles.css"), "a", encoding="utf-8") as f:
    f.write("\n/* live test */\n")
ev_css = read_event(sse, "asset", predicate=lambda p: p.get("kind") == "css")
assert ev_css.get("file") == "css/styles.css", ev_css

# 5. JS edit triggers asset kind=reload
with open(os.path.join(tmp_dev, "js", "app.js"), "a", encoding="utf-8") as f:
    f.write("\n/* live reload test */\n")
ev_js = read_event(sse, "asset", predicate=lambda p: p.get("kind") == "reload")
assert ev_js.get("file") == "js/app.js", ev_js

sse.close()
print("LIVE_UPDATER_SELF_TEST_PASS")
PY
}

stop_stale_server() {
  if [[ -f "$PID_FILE" ]]; then
    local old_pid
    old_pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    stop_pid_if_courtrank "$old_pid"
  fi
  local probe_pid=""
  probe_pid="$(python3 - "$PORT" <<'PY' 2>/dev/null || true
import json, sys, urllib.request
port = sys.argv[1]
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/live/status", timeout=0.4) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        pid = data.get("metrics", {}).get("pid")
        if pid:
            print(int(pid))
except Exception:
    pass
PY
)"
  if [[ -n "$probe_pid" ]]; then
    stop_pid_if_courtrank "$probe_pid"
  fi
}

case "$MODE" in
  sync)
    run_sync
    stop_stale_server
    ;;
  sync-if-needed)
    if need_build_sync; then
      run_sync
      stop_stale_server
    fi
    ;;
  watch)
    run_watch
    ;;
  status)
    run_status
    ;;
  self-test)
    run_self_test
    ;;
esac
