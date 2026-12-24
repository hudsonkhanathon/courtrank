#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CORE_BIN="$DIR/bin/courtrank-core"
APP_BUNDLE="$DIR/CourtRank.app"

if [ ! -x "$CORE_BIN" ]; then
  echo "Missing compiled Rust binary at $CORE_BIN" >&2
  exit 1
fi

case "${1:-}" in
  --self-test)
    echo "Checking CourtRank Rust & macOS binaries..."
    file "$CORE_BIN"
    if [ -x "$APP_BUNDLE/Contents/MacOS/CourtRankDesktop" ]; then
      file "$APP_BUNDLE/Contents/MacOS/CourtRankDesktop"
    fi
    LOG_TMP="$(mktemp)"
    "$CORE_BIN" --port 0 >"$LOG_TMP" 2>&1 &
    PID=$!
    trap 'kill "$PID" 2>/dev/null || true; rm -f "$LOG_TMP"' EXIT
    for _ in $(seq 1 40); do
      if grep -q "COURTRANK_READY" "$LOG_TMP"; then
        grep "COURTRANK_READY" "$LOG_TMP"
        echo "SELF_TEST_PASS"
        exit 0
      fi
      sleep 0.1
    done
    cat "$LOG_TMP" >&2
    exit 1
    ;;
  --web)
    REQ_PORT="${2:-8765}"
    PORT="$(python3 - "$REQ_PORT" <<'PY'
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
    if [ "$PORT" != "$REQ_PORT" ]; then
      echo "Port $REQ_PORT is busy; using http://127.0.0.1:$PORT instead." >&2
    fi
    echo "Starting CourtRank Rust Core on http://127.0.0.1:$PORT (with live dev-dir)..."
    exec "$CORE_BIN" --port "$PORT" --dev-dir "$DIR"
    ;;
  --live)
    shift || true
    exec "$DIR/live_updater.sh" --watch "$@"
    ;;
  --sync)
    shift || true
    exec "$DIR/live_updater.sh" --sync "$@"
    ;;
  --status)
    shift || true
    exec "$DIR/live_updater.sh" --status "$@"
    ;;
  --foreground)
    if [ -x "$APP_BUNDLE/Contents/MacOS/CourtRankDesktop" ]; then
      exec "$APP_BUNDLE/Contents/MacOS/CourtRankDesktop"
    else
      exec "$CORE_BIN" --port 8765
    fi
    ;;
  *)
    if [ -d "$APP_BUNDLE" ]; then
      echo "Launching CourtRank.app (Rust Core + Native WKWebView)..."
      open "$APP_BUNDLE"
    else
      echo "Starting CourtRank Rust Core on http://127.0.0.1:8765 ..."
      "$CORE_BIN" --port 8765
    fi
    ;;
esac
