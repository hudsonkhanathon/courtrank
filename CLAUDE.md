# CLAUDE.md — CourtRank Blueprint & Handoff Instructions

Read this first before building. Both product/video blueprints are merged on `main` under `docs/`.

## Source Blueprints & Rubrics
- **`docs/FITNESS_BLUEPRINT.md`**: Two-sided Coach + Player fitness/coaching blueprint, user-review likes/dislikes, the **10 Core Features** cap, multi-model **Clients & Finances Hub** (MRR/ARR, expenses, 6 interactive charts, yearly federal/NY/SE tax estimator), and Mac/Apple/accessibility standards (Section 7).
- **`docs/OLYMPIC_VIDEO_RUBRIC.md`**: Olympic-baseline **8-phase match rubric**, semi-accurate game rating (`technique_gap + outcome_quality`), **5-level Course Progression Engine**, **4-stage video analysis pipeline**, current CourtRank gap audit, and Mac/Apple/accessibility notes (Section 9).
- **`rust-core/data/rubric_100.json`**: 100-point volleyball coaching checkpoint catalog (60 good / 40 bad across 10 categories) used by `rust-core/src/analysis.rs`.
- **`rust-core/data/analysis_calibration.json`**: Real Apple Vision joint detections across 720p, 480p, and 144p reference clips from `Volleyball 1–3.mp4`.
- **`GROKBOT.md`**: Compact architecture and API route map.

## Core Principles (Do Not Violate)
1. **Mac & Apple-first**: Keep the zero-dependency Rust core (`rust-core/`), native macOS wrapper (`desktop/macos/CourtRankDesktop.swift`), and local Apple Vision pose engine (`scripts/pose_analyzer.swift` -> `bin/courtrank-pose`) as the default offline-capable pipeline. Support `.mov`/`.mp4` drag-and-drop and iPhone/iPad Safari.
2. **Accessible by default (WCAG 2.2 AA)**: Never rely on color alone (pair statuses/deviations with text labels and icons), keep 100% keyboard navigation, VoiceOver/ARIA labels, Dynamic Type scaling, Light/Dark contrast, and `prefers-reduced-motion`.
3. **Zero bloat**: No heavy frameworks or unnecessary dependencies. Use additive, backward-compatible migrations in `rust-core/src/store.rs` and broadcast updates over SSE `/api/events`.
4. **Private client data stays local**: Never commit raw client records, `.mp4`/`.mov` videos, `rust-core/live_state.json`, or `rust-core/target/`.
5. **Olympic baseline rule**: Never grade an Olympic player. Score other players by distance from baseline, and **do not** blend pose confidence into the technique score itself.

## Recommended Build Order
1. **Clients & Finances Hub** (5 billing models, payments, expenses, 6 interactive SVG charts, yearly tax split estimator).
2. **Private Lesson Manager + Coach Homework bridge**.
3. **Player Today: Solo Plan + Fast Drill Logger + Volleyball Rings/Streaks**.
4. **Self-Check Hexagon Progress + Video Lab upgrade** (full-FPS contact sampling, target-player selection, per-checkpoint metric scoring in `analysis.rs`, manual event tagging, coach correction flywheel).
5. **Teams & Group Training + Weekly Recap**.

*(Keep Roster, Chat, Draft Planner, and Haikyuu Index tucked under secondary navigation.)*

## Commands
- Test Rust core: `cargo test --manifest-path rust-core/Cargo.toml`
- Build & sync binaries: `./live_updater.sh --sync`
- Start live dev server: `./live_updater.sh`
- Check JS syntax: `node --check js/app.js`
