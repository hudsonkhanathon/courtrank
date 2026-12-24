# CourtRank — Volleyball Lessons & Video Lab

Focused volleyball coaching app for **private lessons**, **group lessons**, **player self-check progress**, and **video biomechanics analysis**.

## Core Views
- **Video Lab**: Upload `.mp4`/`.mov` footage, run offline Apple Vision pose tracking (`scripts/pose_analyzer.swift`) with low-res upscaling for grainy phone clips, view live wireframe/joint-ball overlays, and score against a **100-point coaching rubric** (`rust-core/data/rubric_100.json`).
- **Self-Check**: Track physical & technique stats on the 1–10 Anime Eyecatch Hexagon.
- **Coaching**: Actionable drills and growth plans generated from weak categories.
- **Clients & Lessons**: Manage private 1-on-1 clients, group lessons, session packs, monthly revenue goal, and paid/pending status.

*(Secondary tools—Roster, Chat, Draft Planner, and Haikyuu Index—remain tucked under **More tools**.)*

## Run Locally (macOS)
```zsh
cargo test --manifest-path rust-core/Cargo.toml
./live_updater.sh
```
Or launch the native wrapper via `./run_courtrank.sh` / `make_desktop_shortcut.sh`.

## Push to GitHub
```zsh
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

See [GROKBOT.md](GROKBOT.md) for the compact AI/Grokbot architecture and API map.
