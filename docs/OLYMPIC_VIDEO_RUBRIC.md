# CourtRank — Olympic Volleyball Rubric & Video AI Architecture (Dec 2026)

**Prepared by:** Toffee · **For:** Hussan Khan (CourtRank, `hudsonkhanathon/courtrank`) · **Date:** Dec 23, 2026 (ET)
**Purpose:** a blueprint for CourtRank's **Olympic-Baseline Volleyball Video Analysis Machine** and **Course Progression Engine**: what every part of a match looks like at the Olympic baseline vs. common errors, how video turns that into a semi-accurate game rating, how gaps become a step-by-step course, and how the video pipeline gets smarter as more videos are loaded and corrected.

---

## 0. Executive summary

1. **Olympic level is the unrated reference.** Olympic/VNL play defines the "what good looks like" standard for every checkpoint. CourtRank never grades an Olympic player. Every other player is scored by **how close they are to that baseline** and, more importantly, by **which specific deviations** show up in their video. Each deviation becomes a fix and a course step.
2. **Every match phase is covered in 8 sections** (serve, serve receive, setting, attack, block, floor defense, transition/out-of-system, positioning/rotation/communication). Each has observable, video-trackable cues, the Olympic baseline (good) indicators, common errors (bad), and a link to the existing 100-checkpoint rubric.
3. **Game rating = technique gap + outcome quality.** Pose deviations measure *how* the player moves; ball/event tracking (pass rating 0–3, kills/errors, aces/errors, digs) measures *what happened*. Both are compared with the baseline and reported per skill with a confidence level.
4. **Course progression = fix the biggest baseline gaps first, one at a time, and unlock the next level only after a video re-check shows the fix held up in game-like play.**
5. **The video machine has 4 stages:** ingestion → perception → Olympic-baseline scoring → progressive learning flywheel (coach corrections become labeled data). It works today on rules + the current Apple Vision pose engine, and gets more accurate as labeled clips accumulate.
6. **CourtRank today** already has the skeleton (100-checkpoint rubric, calibration samples, Apple Vision pose), but the scorer currently samples only ~2 fps / 20 frames, picks whichever person is detected, has no ball or court tracking, and checks broad joint averages per category rather than each checkpoint's own metric. Section 6 lists what to change.

---

## 1. Sources synthesized (and what was actually readable)

| Source | What it contributes | Access in this research |
|---|---|---|
| **FIVB Coaches Manual (Level I, ©2011)** — chapters by Doug Beal (nature of the game), Hiroshi Toyoda (basic individual techniques), Bill Neville (practice design), Philippe Blain (tactics) | Technique chapters for movement/footwork, passing, setting, serving, spiking, serve reception, spike reception (defense), blocking; FIVB serve-evaluation point scale | ✅ Downloaded the official PDF from fivb.com and read the technique chapters |
| **Gold Medal Squared (Carl McGown)** | Biomechanics-first keys; swing-blocking mechanics and bunch read; middle-middle defense; pass/set target distributions | ✅ GMS blocking guide (2026) read; GMS clinic report (Coaching Volleyball, 2019) read |
| **USA Volleyball** — IMPACT, Coach Academy (Bronze/Silver/Gold), NTDP; **John Kessel** articles | "The game teaches the game," contacts per hour, game-like ("grill") training, serving + serve reception as the two key technical skills, reading as a core skill | ✅ Public USAV/Kessel pages (via shared KB). CAP I/II/III is **discontinued**; course videos are login/paywalled 🔒 |
| **Karch Kiraly** (USA women's national team head coach) | Serve-receive discussion on midline vs. off-midline passing | ⚠️ Article pages are mostly video; only the intro text was readable |
| **Bill Neville** (former USA/Canada Olympic coach) | 7 common hitting approach errors and fixes | ✅ Read (Art of Coaching Volleyball) |
| **Arie Selinger, *Power Volleyball*** (1986) | Classic systematic technique/training reference from the 1980s power-volleyball era | 🔒 Book not readable online (Internet Archive borrow / Google Books listing only). Cited only as a reference title, no claims taken from it |
| **Marv Dunphy** (1988 USA Olympic men's head coach) | Olympic-level coaching perspective; *Volleyball Essentials* video text | 🔒 Not readable online; reference only |
| **Doug Beal** | Wrote the FIVB manual's chapter on the nature of volleyball as a team sport | ✅ Via FIVB manual |
| **Japanese defense** (perimeter/rotational/hybrid concepts associated with Japanese teams) | Read-based, dig-first defense; Japan's "Hybrid 6" blocking described by Volleywood | ⚠️ One Volleywood article read; no Shimaoka-authored text found online |
| **Olympic/VNL data** — Mark Lebedew analyses, Science Untangled, Volleyball Canada "Passing: Mind the Gap" | Descriptive elite benchmarks (Paris 2024 serving, reception codes, attack efficiency by type) | ✅ Via shared KB and Lebedew's Paris 2024 serving post |
| **Technique one-pagers**: Volleyball Canada skill sheets, How to Coach Volleyball, Saskatchewan Volleyball serving booklet, Coaching Volleyball (John Forman) | Concrete cues, common errors, fixes per skill | ✅ Via shared KB |
| **CourtRank repo** | `rubric_100.json` (100 checkpoints), `analysis.rs`, `analysis_calibration.json`, `scripts/pose_analyzer.swift` | ✅ Read on `main` |

**Haikyuu** is intentionally **not** used as a rubric source. It can appear later only as fun labels/themes in the UI.

**Honesty note on rubric citations:** CourtRank's `rubric_100.json` labels checkpoints with sources such as "USA Volleyball CAP Level 1 Manual," "FIVB Coaches Manual," "Gold Medal Squared," and several coaching books. I could not verify those exact attributions or the numeric thresholds against the original books (most are not online). Treat the thresholds as **starting hypotheses to calibrate against Olympic footage**, not as published facts.

**Rule on elite numbers:** Olympic/VNL stats are *descriptive baselines for comparison*, not targets to demand from youth players. CourtRank should show youth players their gap as "what to work on next," never "you should hit like an Olympian."

---

## 2. The core rule: Olympic level is the unrated baseline

### 2.1 Definition
- **Baseline (Olympic / top VNL):** the reference. Not scored. Used to define each checkpoint's ideal range and each outcome metric's reference distribution.
- **Everything below** is ranked by **distance from the baseline**.
- **Every detected deviation from the baseline is flagged as something to fix**, with the clip timestamp, the measured value, the baseline range, and the coaching cue.

### 2.2 Gap tiers (proposal — thresholds to calibrate, not published standards)
Show a tier as a *gap from baseline*, e.g., "Varsity — 14 pts from baseline on serve receive."

| Tier | Meaning | How it's earned |
|---|---|---|
| **Baseline (unrated)** | Olympic / top senior international | Reference footage only |
| **National-track** | Very small gap: technique matches baseline on most checkpoints; outcome stats close to elite ranges | Smallest weighted gap |
| **Collegiate** | Small gap; a few repeatable deviations | |
| **Varsity / high club** | Moderate gap; solid base, several technique or decision gaps | |
| **Club / developing** | Larger gap; basics present but inconsistent | |
| **Beginner** | Large gap; fundamentals (base, platform, toss) still forming | Largest gap |

Tier cut-points must be **learned from labeled footage at each level** (Section 6, Stage 4). Until then, show the numeric gap and confidence, and label tiers "provisional."

### 2.3 Two kinds of baseline
1. **Technique baseline:** joint angles, timing, footwork, contact positions — from Olympic pose windows.
2. **Outcome baseline:** what elite rallies produce — pass ratings, attack efficiency by attack type, serve ace/error profile, dig conversion. Example descriptive data (Paris 2024 men, reception codes): perfect 9.3%, good 33.5%, ok 22.7%, poor 23.3%, overpass 3.6%, ace 7.5% of 3,683 receptions (Lebedew). Paris 2024 serving: tournament average ace rate 6.2%, with the top server at 17.4%; Lebedew notes service errors are not necessarily tied to lower serve effectiveness, and samples are small (max 106 serves by one player). Use these as context ranges, not pass/fail lines.

### 2.4 Age and net-height adjustment
A 14U player on a 2.24 m net cannot reproduce Olympic jump-contact heights. Compare **form and timing ratios** (normalized by body size) rather than absolute heights, and compare outcome stats within the player's own level as a secondary view. The Olympic baseline stays the form reference.

---

## 3. Match breakdown: all 8 phases (Olympic baseline vs. common errors)

Legend: **Track** = what a pose/ball/court tracker can observe. **Rubric #** = matching checkpoints in `rubric_100.json`.

### 3.1 Serving (standing float, jump float, jump topspin)
**Track:** toss release point and apex, toss drift, server's feet and step, hitting elbow height at draw, elbow extension and wrist height at contact, wrist angle change through contact (float = stiff), body lean, landing inside the court (jump serve), ball landing zone, serve result (ace / in play / error), serve type.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Consistent toss: in front of the hitting shoulder, repeatable height; FIVB: "always set up the ball," with timing/rhythm from set-up to hit | Toss behind the head or drifting sideways; server reaches or arches back | 1, 2 |
| High draw: hitting elbow at/above shoulder height ("bow and arrow") | Dropped elbow, pushing motion | 3, 4 |
| Hip-to-shoulder sequence; weight transfers forward | No weight transfer; lateral fall-away | 5, 9, 10 |
| Contact high with arm extended | Bent-arm, low contact | 6, 7 |
| Float: firm, stiff hand contact in the center of the ball; short stop (sources differ on follow-through wording) | Wrist breaks over the ball → unwanted spin on a float | 8 |
| Jump serve: approach like a hitting approach, jump **into** the court | Jumping up/back, landing on or over the end line fault | — |
| Tactical: small target, zones, seams; FIVB: direction change comes from front-foot position, not toss or arm swing | "Just over the net" serving; same target every time | — |
| Pressure balance: aggressive enough to hurt passing without spraying errors | High error rate from low-percentage serving under pressure | — |

**Outcome metrics:** serve-in %, ace %, error %, ace-to-error ratio, target-zone accuracy, share of serves that force a pass rating ≤1. FIVB evaluation scale: scoring point = 3, free/easy ball = 2, opponents unable to pass into the attack area = 1; final score = total points ÷ all services.

### 3.2 Serve receive / passing
**Track:** stance width and knee bend at server contact, split-step timing, first-step direction and latency, platform formed before contact (wrists joined, elbows straight), platform angle, contact point relative to midline, feet stopped at contact, pass trajectory apex and landing relative to the setter target zone, pass rating 0–3.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Athletic, medium-low ready base; weight forward | Narrow, upright, stiff stance | 11, 12 |
| Moves early after reading the server; balanced and stopped (or nearly) at contact | Late first step; moving through contact | 13 |
| Platform early, arms straight, angle controls direction; FIVB: ball returns according to the angle of the whole body | Bent elbows, swinging arms at the ball | 14, 15, 16 |
| Relaxed shoulders | Shrugged shoulders, tight neck | 17 |
| FIVB: move to the ball and receive **directly in front of the body**; outside-body reception only when there is no time to move laterally. **Coaching debate:** Karch Kiraly has publicly argued against teaching strict midline passing — flag this checkpoint as "platform in front / controllable," not a rigid midline rule | Late reach far outside the body when the player could have moved | 18, 19 |
| Contact below waist; FIVB: low balls received between the knees; watch for late direction change on floats near the net | Reaching up / standing tall into a dropping float | — |
| Passes **up** to a small target; GMS favors a passing target ~4–5 ft off the net to reduce overpasses | Flat, forward passes; overpasses | — |
| Calls early and loud; "better the ball" on tough serves | No communication; seams lost | — |

**Outcome metric:** pass rating 0–3 (3 = setter has all attackers; 2 = two options; 1 = one option; 0 = ace/unplayable), average pass rating, overpass rate.

### 3.3 Setting
**Track:** setter release from base, path to target, arrival time vs. ball arrival, body under the ball, hand position relative to forehead, elbow/wrist symmetry, hip/shoulder orientation to target, jump vs. standing set, set tempo (time from set contact to attacker contact), set location vs. antenna/net, back-set vs. front-set body shape, out-of-system bump set.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Gets to the target first, then to the ball; balanced finish footwork (right foot slightly ahead) | Late feet — "many bad sets are really late feet" | 21, 28 |
| Hands above the forehead, triangle window, symmetrical elbows | Reaching behind the head; uneven elbows | 22, 23, 27, 29 |
| Extends legs and arms through the ball; wrists release evenly | Back arch / stiff-legged push | 24, 30 |
| FIVB: set ~50–100 cm off the net at adequate height; jump set contacts above the forehead | Sets too tight or too far off; drifting jump sets | 25, 26 |
| Consistent tempo hitters can time | Inconsistent arc/tempo | — |
| FIVB evaluation: accuracy of height/direction, timing with the spiker, **not giving away set direction**, reading opponent blockers, choosing the best attacker | Telegraphed sets; predictable choices | — |
| Out of system: hand-set when possible; bump set when low; libero/back-row player takes the second ball if the setter digs | Forcing a bad hand-set off a low ball; no backup setter | — |

### 3.4 Attacking / hitting
**Track:** transition distance off the net, approach step count and rhythm, penultimate step length and lowering, arm backswing, plant/block-foot angle, knee/hip load depth, takeoff direction (vertical vs. forward drift), hip-shoulder separation, hitting elbow height at draw, contact point relative to shoulder, elbow extension at contact, wrist snap, landing, shot direction vs. block, result (kill / error / blocked / in play).

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| 3- or 4-step approach, slow → fast, small → big | Choppy, short penultimate step | 41, 42, 49 |
| Penultimate step fast, long, low; last step short and quick, converting horizontal speed to vertical jump (Neville) | Short penultimate → drifting toward net, left shoulder passing the ball | 44, 45, 47 |
| Full double-arm backswing | Shallow arm load; jumping before arm load | 43, 48, 50 |
| Correct foot order (no "goofy-footed" approach) | Backwards approach footwork | — |
| High-elbow bow-and-arrow draw; guide arm pulls down | Dropped hitting elbow; shot-put swing | 51, 52, 59 |
| Hip rotates before shoulder (torque) | Flat, arm-only swing without trunk rotation | 53, 60 |
| Contact high, in front of the hitting shoulder; arm extended | Dropping under/behind the ball | 54, 55, 57 |
| Wrist snaps over the ball for topspin | Stiff wrist | 58 |
| Balanced two-foot landing | Stiff or one-foot landing | 56 |
| Shot selection: line/cross/seam/tool/tip; FIVB: use tips and block-outs (three hitting points) against strong blockers | Hitting into the block repeatedly; predictable direction | — |

**Outcome metrics:** kills, errors, attempts, hitting efficiency (K − E) ÷ TA, kill %. Descriptive elite context: USA women 2021 attack efficiency by type — quick 47%, left pin 33%, right side 37%, back row 23%; after reception 40%, transition 32%, after defense 27% (single team/tournament).

### 3.5 Blocking
**Track:** blocker start position and hand position, eye/head direction sequence (pass → setter → hitter), footwork type (shuffle/crossover/swing), first vs. second step size, takeoff timing vs. hitter contact, vertical vs. forward drift, arm path (over vs. up-then-over), hand penetration past the net plane, gap between hands, gap between adjacent blockers, landing, net touches.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Early eyes: off the pass onto the setter, then to the hitter (GMS: early vision drives everything) | Watching the ball/passer too long; late read | 64 |
| Swing block: small first step, big crossover second step, square to the net at takeoff (GMS) | Big, slow first step; shuffle-only on long moves | 62 |
| GMS prefers hands starting low (compact, faster first move); **note:** CourtRank rubric #61 says hands loaded high at shoulders — sources differ, so make this a configurable checkpoint and calibrate from Olympic clips | Dropping elbows / hands late before jump | 61, 67 |
| Slight elbow bend at takeoff, hands go **over** the net in one motion (GMS) | Straight-arm "up then over" double move | 65 |
| Hands together, fingers spread, pressing over | Wide wrist gap; reaching sideways | 66, 68, 70 |
| Vertical jump, no drift into net | Broad-jumping into the net; net touch | 63, 69, 77 |
| FIVB: timing matters — badly timed jumps let the ball fall between blocker and net; penetration targets roughly elbow over net (men) / mid-forearm (women) | Late or early jump | — |
| Double block closes the seam | Open seam between blockers | 71, 79 |

### 3.6 Floor defense / digging
**Track:** base position relative to system (perimeter/rotational), split-step timing relative to hitter contact, stillness at hitter contact, center-of-gravity height, weight on balls of feet, first move direction, platform/emergency contact type, dig trajectory toward target (HTCV: ~5 ft above antenna, 5–10 ft off net), dig result, recovery.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Wide, low read stance; weight forward | Heels locked, upright stance | 81, 82, 83, 88 |
| Arms neutral, ready | Arms tucked or high | 84 |
| Split-step timed so the defender is stopped/balanced at hitter contact | Drifting through the hitter's swing | 85, 90 |
| Low pursuit angle, body behind the ball | Lunging upright | 86, 87 |
| Controlled platform; digs stay in the court and up to target | Overextended platform; overpassing a dig | 89 |
| FIVB: back-court players keep base positions; reception area mostly between shoulder and knee; avoid taking spiked balls above shoulder height | Standing tall, reaching high | — |
| Reads hitter's approach direction, last steps, arm swing, and blocker hand position (FIVB anticipation cues) | Guessing / late reactions | — |
| Emergency plays (sprawl, dive, roll) with quick recovery | Staying down after a dive | — |

### 3.7 Transition & out-of-system play
**Track:** time from block landing (or dig) to leaving the net / getting up, hip opening, depth of drop off the net, approach start timing vs. set, coverage positions around the hitter, second-ball setter identity, attack type (in-system vs. OOS), result.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Lands from the block, opens hips to the court, drops off the net under control | Backpedaling square to the net; drifting into another hitter's lane | 31, 32, 37, 39 |
| Low, balanced transition stance; split-step/brake before the approach | Flat-footed upright waiting; running past the transition spot | 33, 35, 38, 40 |
| Explosive approach from transition | Late, rushed approach | 34 |
| Level head, tracking the setter | Head bobbing, losing the ball | 36 |
| Coverage: low, compact posture around the hitter for blocked balls | No coverage; standing tall | 75 |
| OOS choices: higher-percentage shots, attack seams/middle, use tips when needed | Low-percentage power swings on bad balls; free balls given away | — |
| Quick recovery after contact to the next role | Post-contact freeze | 91, 95, 99 |

### 3.8 Court positioning, rotation & communication
**Track (needs court homography + multi-player tracking):** player positions at serve, at serve contact, at set, at attack; overlap/rotation legality; serve-receive formation (W / U / 3-passer / 2-passer); seam spacing; base-to-defend movement; free-ball transition (all players release to attack positions); spacing between teammates. Audio (optional): call timing/loudness — often not reliable on phone video, so treat as coach-tagged.

| Olympic baseline (good) | Common errors (bad) | Rubric # |
|---|---|---|
| Correct rotation, no overlaps at serve | Overlap faults; wrong base | — |
| Receive formation matched to passing level; seams owned | Gaps/seams unowned; players too close | 97 |
| Defenders start in base, read, then release to digging spots ("base → read → release") | Standing on fixed dots; late release | — |
| Free ball: front-row attackers pull off the net to approach positions | Hitters stuck at the net on free balls | — |
| Balanced spacing; head tracks the ball through phases | Silhouette overlap; losing the ball | 93, 96 |
| Posture stays athletic through long rallies | Slouching / fatigue posture late in sets | 92, 98 |

---

## 4. Semi-accurate game rating

### 4.1 Inputs
1. **Technique features** per contact: joint angles, timing, positions, normalized by body size (from pose).
2. **Event outcomes** per contact: serve result and zone, pass rating 0–3, set quality, attack result, block touch, dig result (from ball tracking + coach tags).
3. **Context:** skill type, in-system vs. OOS, rotation, set score, camera quality.

### 4.2 Per-contact score
For each detected contact:
`checkpoint_gap = clamp((measured − baseline_edge) / tolerance, 0, 1)` for each applicable checkpoint.
`technique_score = 100 × (1 − weighted mean gap)` over visible checkpoints.
`outcome_score = 100 × normalized outcome` (e.g., pass 3 → 100, 2 → ~70, 1 → ~40, 0 → 0; kill → 100, in-play attack → 55, error/blocked → 0 — weights to calibrate).
`contact_score = α × technique_score + (1 − α) × outcome_score` (start α ≈ 0.6 for developing players, since technique drives long-term improvement; calibrate α later).

### 4.3 Match rating
- **Per-skill rating** = confidence-weighted average of that skill's contact scores (serve, serve receive, setting, attack, block, defense, transition, positioning).
- **Overall match estimate** = weighted average of per-skill ratings, with weights by position (e.g., libero: serve receive/defense heavy; setter: setting/transition heavy) — weights configurable.
- **Report as gap:** "Match estimate 68 / 100 → ~32 pts from Olympic baseline (Varsity range, provisional)." Never output an Olympic player's rating.

### 4.4 Confidence
Confidence per checkpoint and per skill depends on:
- pose detection rate and joint confidence,
- resolution/FPS tier (720p / 480p / 144p),
- camera angle (side view best for approach/arm swing; end-line view best for zones/targets),
- whether the ball was tracked,
- number of contacts observed (small samples → wider uncertainty; show "based on N contacts").
Low-confidence checkpoints are shown as "not visible — re-film from …" instead of being scored. **Don't blend pose confidence into the score itself** (today's code adds 10% of pose confidence into the overall score), because that makes a grainy video look like worse technique.

### 4.5 Output for the player/coach
- Overall gap + provisional tier + confidence.
- Per-skill bars vs. baseline.
- **Top 3 deviations** with timestamped clip, measured vs. baseline, cue (≤5 words, external focus where possible), and the course step it unlocks.
- Strengths: checkpoints consistently inside the baseline range.

---

## 5. Course Progression Engine

### 5.1 Principle
Turn each flagged deviation into a **micro-skill** with levels. Progress is proven by **video re-checks**, first in controlled reps, then in game-like play (Kessel/USAV: players learn by doing; game-like training and contacts per hour matter; blocked practice only to establish basic competence, then random/game-like).

### 5.2 Level ladder per micro-skill
| Level | Goal | Example (serve receive: late first step) | Pass check |
|---|---|---|---|
| L1 Understand | See the baseline vs. own clip side by side | Olympic passer vs. player's clip, first-step latency highlighted | Player/coach marks "seen" |
| L2 Isolate | Slow, controlled reps of the fix | Shadow split-step + first step on server toss cue | Video: split-step timed to contact in ≥70% of reps |
| L3 Feed | Fix under tossed/easy served balls | Partner serves easy floats | Video: contact in front of body, stopped feet |
| L4 Game-like | Fix holds in rallies that start with a serve | 3-passer serve receive games, mixed serve types | Video: pass rating average improves; deviation rate drops |
| L5 Pressure | Fix holds under score pressure | Serve-receive under scoring rules, late-set pressure | Match video re-check |

The ~70% success idea comes from Volleyball Canada's "advance when ~2 of 3 attempts succeed" (adapt per level).

### 5.3 Course generation logic
1. Rank deviations by **impact × frequency × fixability** (impact = weight in match rating; frequency = share of contacts showing it; fixability = how foundational it is).
2. Pick **1 primary focus + 1 secondary** (one task at a time for the player).
3. Build a 2–4 week block: 2–3 sessions/week, each with a warm-up game, the level's drill/game, and a short video check.
4. Foundational order when several gaps exist: movement/ready base → serve + serve receive → setting → attack approach → block/defense → transition/tactics.
5. Unlock the next level only when the re-check passes **and** confidence is adequate; otherwise ask for a better camera angle.
6. Re-run the full match rating after each block; show gap closed per skill.

### 5.4 Example course map (attack: short penultimate step)
| Step | Drill / game | Video check |
|---|---|---|
| L1 | Side-by-side Olympic approach vs. player's | — |
| L2 | Approach-jump laps (L-R-L-jump for right-handers), no ball | Penultimate stride length vs. hip height |
| L3 | Tennis-ball throws with full approach | Arm-leg timing; plant behind the ball |
| L4 | Live sets, hit line/cross/away from body | Contact in front of shoulder; vertical takeoff |
| L5 | 6v6 with block; OOS hitting | Kill/error profile; deviation rate in matches |

### 5.5 Drill sources
Use the shared drill library's game-like drills (zone serving games, 3-passer serve receive with 0–3 rating, wall setting, approach laps + tennis-ball throws, read-block "detective," dig 3v3 with live attackers, out-of-system hitting games). Keep JCC team materials separate from AVA materials, and keep private-client details out of shared docs.

---

## 6. Progressive video analysis machine — 4-stage architecture

### Current CourtRank state (read on `main`, Dec 23, 2026)
- `scripts/pose_analyzer.swift` → `bin/courtrank-pose`: Apple Vision body pose, 17 joints, per-frame metrics (knee/elbow angles, torso lean, stance ratio, symmetry, shoulder tilt, wrist height vs shoulder, hip height), peopleCount, low-res upscaling for <640px video.
- `analysis.rs` calls the pose binary with `--fps 2 --max-frames 20`, so a clip is judged from at most 20 frames at 2 fps — too sparse to catch contact moments, toss apex, or takeoff.
- Scoring computes clip-wide averages and applies broad category rules (e.g., "Serve" checks high reach / torso / shoulder tilt), **not each checkpoint's own metric** in `rubric_100.json`.
- Overall score = 90% rubric + 10% pose confidence, clamped to 35–99, graded S–C.
- Calibration file holds 3 sample clips (720p, 480p, 144p) of ~10 s each with only 4–6 detected frames, and frames show up to 12–13 people — so player selection matters.
- No ball tracking, court lines, rally segmentation, or action classification yet.
- Output already includes strengths, flaws, and a 3-step training plan — a good base for the course engine.

### Stage 1 — Ingestion & normalization
- Accept .mp4/.mov uploads (existing `POST /api/analysis/upload`).
- Probe resolution, FPS, rotation, duration (ffprobe); normalize rotation; keep original FPS for contact detection (don't downsample to 2 fps).
- Quality tier: 720p+, 480p, ≤240p; low-res upscaling already exists.
- Player selection: user taps the target player (or picks a jersey color/court zone) on a reference frame; tracker follows that player.
- Rally segmentation: detect serve events (ball leaving server / whistle not needed) → rally end (ball dead / floor contact / long pause). Start with simple heuristics + manual rally markers; improve with a learned rally classifier later.
- Output: `clip_manifest.json` (video id, fps, resolution, rallies[], target player).

### Stage 2 — Perception
| Component | Today | Next options |
|---|---|---|
| Player pose | Apple Vision (macOS) | MediaPipe, YOLO-pose, ViTPose, RTMPose — pick based on repos Hussan shares |
| Multi-person tracking | none (counts people) | ByteTrack / OC-SORT style trackers on person detections |
| Ball tracking | none | TrackNet-family models; volleyball-specific VballNet (TrackNetV4-based) |
| Court / net | none | Court line detection + homography from court corners; net/antenna detection → map pixels to court meters and zones 1–6 |
| Action classification | none | Contact detection from ball trajectory direction changes + pose proximity; classify serve / pass / set / attack / block / dig with a temporal model (e.g., pose-sequence classifier) |
| Audio (optional) | none | Whistle/contact sounds as weak rally/contact cues |

Perception output contract (proposed `perception.json`): per frame `{t, players:[{track_id, joints, conf}], ball:{x,y,conf}, court:{homography}}` plus `contacts:[{t, track_id, action, action_conf}]`.

### Stage 3 — Olympic-baseline scoring
- Window each contact (e.g., −0.6 s to +0.4 s around contact; longer for approaches).
- Compute each checkpoint's **own metric** from the rubric (angles, distances normalized by torso/body height, timing relative to contact), instead of category-wide averages.
- Compare with **baseline ranges** stored in a versioned `olympic_baseline.json` (per checkpoint: ideal range, tolerance, view requirements, age/net adjustment).
- Combine technique gaps + outcomes (Section 4) → per-skill and overall gap, confidence, top deviations.
- Integrate in `rust-core/src/analysis.rs`; keep `rubric_100.json` as the checkpoint catalog; use `analysis_calibration.json` for thresholds and per-quality-tier adjustments.
- Keep the backend zero-dependency: heavy perception can run as external binaries (like `courtrank-pose`) that write JSON the Rust scorer reads.

### Stage 4 — Progressive learning / training flywheel
1. **Coach review UI:** timeline of detected contacts; coach can correct action label, player ID, pass rating/attack result, and mark a checkpoint "agree / disagree," with optional note.
2. **Label store:** append-only `labels/` with corrected contacts, pose windows, ball tracks, and outcomes; keep model/rubric version for traceability.
3. **Calibration loop:** periodically refit checkpoint tolerances and tier cut-points from labeled clips (e.g., baseline ranges from Olympic clips; tier boundaries from labeled clips of each level). Write results to `analysis_calibration.json` with a version.
4. **Model improvement:** once enough labels exist (hundreds of contacts per action), fine-tune action and error classifiers; use active learning — send low-confidence contacts to the coach first.
5. **Evaluation:** hold-out labeled set; track agreement with coach labels per skill and per quality tier before shipping new thresholds.
6. **Privacy:** videos of minors need parent/guardian consent and limited retention; keep private-client data within Client Tracker rules.

### Integration points for the GitHub repos Hussan will share
- Wrap each repo as a **perception adapter** that writes the `perception.json` contract, so the Rust scorer stays model-agnostic.
- Map repo outputs: ball tracks → contact detection + outcomes; court registration → zones/homography; pose → checkpoint metrics; action labels → skill routing.
- Record each adapter's name/version in results for reproducibility.
- Keep Apple Vision as the macOS default fallback.

### Build order (practical)
1. Raise pose sampling to full FPS around contacts; add target-player selection.
2. Make `analysis.rs` evaluate each checkpoint's own metric; separate confidence from score.
3. Add manual event tagging in Video Lab (serve/pass/set/attack/block/dig + result) → enables outcome scoring immediately.
4. Add ball tracking + court homography (from shared repos) → automatic events and zones.
5. Add coach correction UI + label store → calibration.
6. Add course engine on top of top deviations.

---

## 7. Data contracts (proposed)

**Checkpoint result**
`{ "id": 42, "skill": "spike", "measured": 0.72, "baseline": ">= 1.1x hip height", "gap": 0.35, "visible": true, "confidence": 0.81, "t": 134.2 }`

**Skill summary**
`{ "skill": "serve_receive", "technique": 71.0, "outcome": 64.5, "rating": 68.4, "gap_from_baseline": 31.6, "tier": "varsity_provisional", "contacts": 14, "confidence": 0.74 }`

**Course step**
`{ "micro_skill": "sr_first_step_timing", "level": 3, "focus": "primary", "drills": ["shadow split-step on toss", "easy float serve receive"], "pass_check": "split-step on time in >=70% of contacts", "recheck_video_required": true }`

---

## 8. Open questions for Hussan
1. Which GitHub repos should plug into perception (ball tracking, court detection, pose, action recognition)?
2. Should the first version rely on manual event tagging in Video Lab until ball tracking is added?
3. Which camera angle will players mostly film from (side, end line, corner)?
4. Should tier names be shown to players, or only the gap and next fix?

---

## 9. Mac, Apple Ecosystem & Accessibility Implementation Notes

All video analysis, athlete review, and course progression interfaces built on top of this rubric must follow **Mac & Apple-first** and **accessible-by-default** standards:

1. **Apple Silicon & Apple Vision Native Pipeline**
   - Keep `scripts/pose_analyzer.swift` (`bin/courtrank-pose`) and Apple Vision (`VNDetectHumanBodyPoseRequest` / 3D pose + CoreML / Metal acceleration) as first-class local perception adapters on macOS, running fast on Apple Silicon without requiring cloud GPU spend for baseline analysis.
   - Support direct iPhone/iPad `.mov` (HEVC, 60fps/120fps slow-mo) ingestion via AirDrop, Photos, or Finder drag-and-drop without forcing users through external converters.
   - Any external GitHub perception repos plugged into the `perception.json` adapter layer must either run cleanly on macOS Apple Silicon (Metal/MPS/CoreML/ONNX) or degrade gracefully to the local Apple Vision adapter.
2. **Accessible Video Review & Course Progression**
   - **Never rely on color-only skeleton overlays:** Pair every green/yellow/red Olympic-baseline deviation with clear text labels, numeric deltas, and high-contrast markers.
   - **VoiceOver & Keyboard Control:** Full keyboard scrubbing (frame-by-frame, play/pause, jump to flagged phase), semantic ARIA/AppKit labels for every phase score and course level, and screen-reader-friendly plain-language summaries of every video critique.
   - **Dynamic Type, High Contrast & Reduced Motion:** Respect macOS/iOS Dynamic Type, Increase Contrast, Dark/Light appearance, and Reduce Motion across all video overlays, trend charts, and course progression cards.
