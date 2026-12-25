# GROKBOT.md — Compact Handoff Map

Keep context small: read only the file needed for your change.

Product/architecture blueprints: `docs/FITNESS_BLUEPRINT.md` (Coach + Player fitness, Clients & Finances, Mac/Apple/accessibility).
Olympic video rubric & analysis machine: `docs/OLYMPIC_VIDEO_RUBRIC.md` (8-phase match rubric, course progression, 4-stage video pipeline).

## Architecture
- **Backend**: `rust-core/` (zero-dep `std` Rust HTTP/1.1 + SSE server, embedded assets).
  - `src/main.rs` — CLI (`--port`, `--data-file`, `--dev-dir`).
  - `src/server.rs` — routes, SSE `/api/events`, static `/assets/` serving.
  - `src/store.rs` — atomic JSON persistence (`league_state.json`), Finance CRUD, Draft Planner, Analysis history.
  - `src/analysis.rs` — scores pose JSON against `data/rubric_100.json` (100 checkpoints) & `data/analysis_calibration.json`.
  - `src/live.rs` — `LiveHub` SSE broadcaster.
- **Pose Engine**: `scripts/pose_analyzer.swift` -> `bin/courtrank-pose` (macOS Apple Vision + Lanczos upscaling for <640px video).
- **Frontend**: `index.html`, `css/styles.css`, `js/app.js` (default tab: `analysis` Video Lab).

## Key API Endpoints
- `GET /api/health`, `GET /api/bootstrap`, `GET /api/state`, `GET /api/events` (SSE)
- `GET /api/analysis/bootstrap`, `POST /api/analysis/sample`, `POST /api/analysis/upload`
- `GET /api/finance`, `POST /api/finance/client/{add,update,delete}`, `POST /api/finance/goal`
- `POST /api/draft/plan` (`{ customPrompt, balanceMode }`)

## Commands
- Test: `cargo test --manifest-path rust-core/Cargo.toml`
- Build/sync: `./live_updater.sh --sync`
- Live dev server: `./live_updater.sh`
