# CourtRank - Fitness App Attributes & Volleyball Blueprint (Dec 2026)

*Prepared by Toffee for Hussan, Gemini, and Antigravity. Research date: Dec 23, 2026. Updated Dec 23, 2026 with user reviews (Section 5) and the 10 Core Features (Section 6). Target repo: `hudsonkhanathon/courtrank`.*

---

## 1. Overview & Goal

**Goal:** Turn CourtRank into a **volleyball-centric fitness & coaching app** with two clear sides:

| Side | Who | What they get |
| --- | --- | --- |
| **Coach side** | Volleyball coaches (private trainers + club/team coaches) | Much better access and tools for **private lessons**, **teams** (group/team training), and **finances** (session packs, payment status, monthly revenue goals, invoicing/client tracking) |
| **Player side** | Players / lesson clients | A distinct, engaging way to **train on their own via a website** between coached sessions: solo volleyball drills, daily habit streaks, Self-Check hexagon progress, and Video Lab form feedback |

### CourtRank today (from README + GROKBOT.md on `main`)
- **Video Lab** (default tab): upload `.mp4`/`.mov`, offline Apple Vision pose tracking (`scripts/pose_analyzer.swift` -> `bin/courtrank-pose`, low-res upscaling), wireframe overlays, scored against the **100-point coaching rubric** (`rust-core/data/rubric_100.json` + `analysis_calibration.json`).
- **Self-Check**: 1-10 hexagons. Physical axes: Power, Jumping, Stamina, Speed, Agility, Game Sense. Technique axes: Serve, Reception, Dig, Setting, Spike, Block. Ranks out of 60: S / A / B+ / B / R.
- **Coaching**: drills and growth plans generated from weak categories (`rust-core/data/coaching.json`: focus title, tips, microDrill, video links).
- **Clients & Lessons**: private 1-on-1 clients, group lessons, session packs (e.g. 5-Pack / 10-Pack), rate, sessions used/total, paid/pending flag, monthly revenue goal (default 1800). API: `GET /api/finance`, `POST /api/finance/client/{add,update,delete}`, `POST /api/finance/goal`.
- **More tools** (secondary): Roster, Chat, Draft Planner, Haikyuu Index.
- **Stack**: zero-dependency Rust HTTP/SSE backend (`rust-core/`, atomic JSON store `league_state.json`, SSE `/api/events`), vanilla HTML/CSS/JS frontend. CI runs `cargo test` + `node --check js/app.js`.

The sections below pull the best attributes from ABC Trainerize, habit trackers, MyFitnessPal, Apple Fitness, and other top fitness apps, then map them onto these two sides.

---

## 2. App-by-App Best Attributes

### 2.1 ABC Trainerize (coach / business platform) - primary model for the Coach side
- **Client management**: each client has programs, workouts, habits, progress, and messages in one profile; coaching vs basic client seats.
- **Programs & templates**: phased custom programs built from scratch or copied from templates; ready-made workout/exercise library; AI Workout Builder drafts a structured workout from a goal description that the coach edits.
- **Habit coaching**: assign custom or pre-made habits to clients, schedule them, track compliance; habit streaks and milestone badges.
- **Progress tracking**: body stats, before/after photos, weekly compliance graphs, exercise progress graphs.
- **Engagement**: 1-1 and group messaging, voice messages, personalized auto-messages, video calls; Groups (community spaces), Challenges (leaderboard or "threshold - everybody wins"), Workout of the Day for groups, badges, high-fives/reactions.
- **Scheduling**: appointments and classes (1-1, group, consultations), client self-booking, prospect booking via profile page, calendar sync to phone calendars.
- **Payments & packages**: sell coaching packages, memberships, subscriptions; one-time or recurring payments via Stripe; automated product delivery; client offboarding.
- **Group coaching**: groups, group messaging, challenges, WODs, cohort-based programs.
- **Branding**: white-labeled iOS/Android app; integrations (Apple Watch, Garmin, Fitbit, Withings, Zapier, YouTube video import, Mindbody).

### 2.2 Habit Tracker apps (Streaks, Habitify, Habitica, Loop, etc.) - model for player self-training
- **Streaks**: current + best streak, completion rate, history; schedules by specific days, days per week/month, every X days, several times a day.
- **Habitify**: habits sorted into morning/afternoon/evening; measurable targets per habit (e.g. 30 km/month, daily/weekly/monthly targets); current + longest streak where **skipping a day doesn't break it**; week view, charts, completion calendar; syncs across web/mobile/watch.
- **Habitica**: gamified RPG loop (XP, levels, character); parties/quests where a missed daily affects the group; challenges and guilds; flexible repeat schedules.
- **Common patterns**: one-tap check-off, visual heatmaps/calendars, reminders, micro-habits (tiny daily actions), flexible schedules that fit real life instead of rigid daily-only rules.

### 2.3 MyFitnessPal (fast logging + goals)
- **Multi-modal fast logging**: barcode scanner, camera Meal Scan, voice logging, multi-day logging, quick add.
- **Goal customization**: custom goals by day of week, goals by meal, macros by gram or percentage.
- **Insights**: customizable nutrient dashboard, food analysis, **weekly digests** of nutrition/fitness progress, data export.
- **Ecosystem**: syncs with many apps/devices; web + iOS + Android.

### 2.4 Apple Fitness (daily loop + motivation)
- **Activity Rings**: three simple visual goals (Move / Exercise / Stand); overlapping ring = exceeded goal; home/lock-screen widgets.
- **Daily closure loop**: clear "close your rings" target every day.
- **Trends**: last 90 days vs last 365; up/down arrows with short coaching nudges (e.g. "walk an extra quarter mile a day").
- **Awards & streaks**, workout history/sessions, customizable summary.
- **Fitness+**: trainer-led guided sessions with personalized recommendations.
- **HealthKit**: aggregates data from third-party apps.

### 2.5 Other top fitness apps
| App | Standout attributes |
| --- | --- |
| **Strava** | Social accountability feed (kudos, comments), segments/leaderboards, streaks, PR badges, route replays, clubs |
| **WHOOP** | One color-coded daily Recovery % (green/yellow/red) + a concrete daily Strain target; habit journal linking behaviors to recovery |
| **Oura** | Translates biometrics into two lines of plain-English guidance on the home screen; early strain/illness alerts; readiness score |
| **Garmin Connect** | Body Battery timeline, training load/status, training readiness, race predictors, Daily Suggested Workouts |
| **Hevy** | Clean set logging (warm-up, drop sets, failure, supersets, auto rest timers), last session shown next to each set, friends feed for PRs, CSV export |
| **Strong** | Fastest per-set logging, big tap targets, auto-starting rest timer, plate/warm-up calculators, no clutter |
| **Fitbod** | Adaptive workout generator that accounts for muscle fatigue, available equipment, session length, goals; 1,000+ HD exercise video demos |
| **MacroFactor** | Closed-loop: compares logged intake to weight trend and auto-adjusts weekly targets |
| **Nike Training Club** | Polished multi-week trainer-led video programs (strength, mobility, conditioning, recovery), offline downloads, fully free |

### 2.6 Bonus: what fitness app ads & onboarding emphasize
- **The ad is a product demo**: quick visual hook -> show the scan/analysis -> reveal a personalized score or breakdown -> promise a plan -> transformation payoff.
- **Personalized plan fast**: a short quiz (goal, level, position, equipment, time) that produces "your plan" in about 60 seconds.
- **Quick-win first session**: get the user to one completed action and visible feedback in the first session.
- **Streak / transformation hooks**: "day 1 vs day 30", before/after progress, streak counters.
- **Week one decides retention**: onboarding should deliver the promised moment quickly and give a reason to come back tomorrow.

---

## 3. Volleyball-Centric CourtRank Mapping

### 3A. COACH SIDE: Private Lessons, Teams & Finances

#### 3A.1 Private lessons (Clients & Lessons + Coaching)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Client profile hub (Trainerize) | One page per private client: package, sessions used/left, paid status, position, focus notes, latest Video Lab score, Self-Check hexagon, assigned habits, session history |
| Program templates + phased programs (Trainerize) | Lesson plan templates by skill/level (e.g. "Serve receive foundations - 5 sessions"); copy a template to a client and tweak |
| AI Workout Builder (Trainerize) | "Draft lesson plan" from the client's weak hexagon axes + last Video Lab rubric misses, pulling drills from `coaching.json`; coach edits before saving |
| Assign habits (Trainerize) | Coach assigns between-lesson homework habits (e.g. "50 wall passes daily", "3x/week jump training") that show up on the player's side |
| Compliance & progress graphs (Trainerize) | Per-client view of homework completion %, hexagon change over time, Video Lab rubric score trend |
| Session notes / check-ins (Trainerize) | After each lesson: quick note + what improved + next focus; auto-decrements sessions used in the pack |
| Messaging / voice notes (Trainerize) | Optional later: coach feedback notes on a player's Video Lab clip (text first) |

#### 3A.2 Teams & group training (Clients & Lessons group lessons + Roster)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Groups + group messaging (Trainerize) | Team space per group/team: roster, practice plan, team goals, announcements |
| Challenges: leaderboard or threshold (Trainerize) | Team challenges such as "team logs 5,000 wall passes this week" (threshold, everyone wins) or serve-accuracy leaderboard |
| Workout of the Day (Trainerize) | **Drill of the Day** pushed to a team; players check it off on the player side |
| Classes & attendance (Trainerize) | Group lesson / practice attendance tracking; sessions counted per group package |
| Shared accountability (Habitica parties) | Team streak: team keeps its streak if most players complete the daily drill |
| Balanced teams (existing Draft Planner) | Keep Draft Planner under More tools; reuse its balance logic for practice squads |

#### 3A.3 Finances (Clients & Lessons finance)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Session packs & packages (Trainerize) | Extend existing packs: pack type, sessions total/used/remaining, price, start date, renewal reminder when 1-2 sessions remain |
| Paid / pending status (Trainerize payments) | Keep paid/pending; add **partial**, due date, payment method note, and payment history per client |
| Monthly revenue goal (existing) | Progress bar toward monthly goal; collected vs pending vs projected (from remaining scheduled sessions) |
| Invoicing | Simple printable/exportable invoice or receipt per pack (HTML print view; no external payment processor needed yet) |
| Recurring subscriptions / memberships (Trainerize) | Monthly team/group fees with recurring status |
| Revenue breakdown | By private vs group, by month, per client; CSV export |
| Client tracking | Active / paused / ended clients; last lesson date; "needs follow-up" when a client hasn't booked in 2+ weeks |

> Privacy note: private client details (especially minors) should stay inside CourtRank's local data; don't export them to shared docs.

### 3B. PLAYER SIDE: Self-Guided Web Training

#### 3B.1 Daily training loop (Apple Fitness + habit trackers)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Activity Rings (Apple) | **Volleyball Rings**: e.g. Touches (ball contacts), Drills (completed drills), Mobility/Conditioning minutes; closes daily |
| Streaks with flexible schedules (Streaks, Habitify) | Daily training streak; allow "X days per week" goals and streak-safe rest days / skips |
| Micro-habits (habit trackers) | Small solo habits: 10 min wall passing, 20 serves, mobility, visualization |
| Heatmap / completion calendar (Habitify) | Monthly calendar heatmap of training days |
| Reminders | Optional browser reminder or "today's plan" banner |
| Morning/afternoon/evening slots (Habitify) | Group today's drills by time of day if helpful |

#### 3B.2 Today's plan & adaptive drills (Fitbod, Nike Training Club, Coaching tab)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Adaptive generator by fatigue, equipment, time (Fitbod) | **Today's Solo Plan** built from weakest Self-Check axes + latest Video Lab misses + available equipment (wall, ball, partner?) + time available (10/20/40 min) + recent load |
| HD exercise demos (Fitbod) / guided programs (NTC, Fitness+) | Each drill card links its demo video (already in `coaching.json`) and shows tips |
| Multi-week programs (NTC) | 4-week solo programs per skill (e.g. "Jump serve program") |
| Coach-assigned homework (Trainerize) | If the player is a coach's client, coach-assigned habits/drills appear at the top of Today's Plan |

#### 3B.3 Fast logging (Hevy, Strong, MyFitnessPal)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| One-tap set logging, big targets, previous session shown (Hevy, Strong) | Log reps per drill with +/- steppers; show last session's number beside it |
| Auto rest timer (Strong) | Optional rest timer between drill sets |
| Multi-modal logging (MyFitnessPal: voice/photo/barcode) | Quick log buttons; later optional voice entry; Video Lab upload as the "scan" equivalent |
| Progress records / PRs (Hevy, Strava) | Personal bests: vertical jump, serve streak, passing accuracy, Video Lab score |

#### 3B.4 Progress & feedback (Self-Check hexagon, Video Lab, Apple trends, weekly digests)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Self-Check hexagon (existing) | Show current vs previous hexagon overlay; highlight growth axes |
| 100-point rubric (Video Lab) | After an upload: score + top 3 fixes + linked drills; track score over time |
| Trends with coaching nudges (Apple) | "Your serve score is up 6 points vs last month" / nudge if declining |
| Weekly digests (MyFitnessPal) | Weekly recap: sessions, streaks, rings closed, hexagon changes, best clip |
| Before/after (Trainerize progress photos) | Before/after comparison of two Video Lab clips of the same skill |

#### 3B.5 Readiness & load (WHOOP, Oura, Garmin)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Green/yellow/red readiness + target (WHOOP) | Simple **daily check-in**: sleep, soreness, energy (1-5) -> green/yellow/red training suggestion |
| Two-line plain-English guidance (Oura) | "You're a bit sore today - go lighter: technique reps, skip max jumps." |
| Training load (Garmin) | Count weekly sessions/reps; flag big spikes before tournaments |

#### 3B.6 Motivation & social (Strava, Habitica, Trainerize badges)
| Best attribute (source) | CourtRank feature idea |
| --- | --- |
| Badges & milestones (Trainerize, Apple awards) | Badges: 7-day streak, first 100 serves, first Video Lab 80+ |
| Kudos / high-fives (Strava, Trainerize) | Coach or teammates can react to completed drills |
| Gamified ranks (Habitica, existing S/A/B+/B/R ranks) | Lean into the existing rank system + Haikyuu flavor lightly for fun |
| Team challenges (Trainerize) | Player sees team challenges from the coach side |

#### 3B.7 Onboarding (fitness app ads/onboarding patterns)
- Short quiz: position, level, goals, equipment, minutes per day -> **personalized solo plan in about 60 seconds**.
- First session ends with a visible win (ring progress, first streak day, or a Video Lab score).
- Optional: "Upload a clip to see your form score" as the hook.

---

## 4. Top UX & Engagement Patterns to Adopt (for Antigravity implementation)

> **Note (Dec 23 update):** Section 6, *The 10 Core Features of CourtRank*, is now the scope to build from. The prioritized list below is kept as background detail.

Prioritized, modular, and designed for zero-dep Rust + vanilla JS + JSON store. Each item is a suggestion; confirm scope with Hussan before large changes.

### Priority 1 - Coach side core
1. **Client profile hub** in Clients & Lessons: package/sessions left, paid status, focus notes, latest hexagon + Video Lab score, assigned habits, session log.
2. **Session packs upgrade**: sessions remaining, renewal reminder, partial payments, due dates, payment history. New fields in `finance.clients`, additive migration in `store.rs`.
3. **Revenue dashboard**: monthly goal progress bar, collected vs pending vs projected, private vs group breakdown, CSV export.
4. **Simple invoice/receipt** print view per pack.
5. **Session notes**: log a lesson -> decrement pack -> note + next focus.

### Priority 2 - Player side core
6. **Today's Solo Plan**: drills from weakest axes + Video Lab misses + equipment + time; drill cards with tips + demo links.
7. **Volleyball Rings + streaks**: daily rings, streak with flexible weekly targets and rest days, calendar heatmap.
8. **Fast drill logging**: +/- steppers, last-session value shown, PRs.
9. **Coach homework bridge**: coach-assigned habits appear on the player's Today view; completion flows back to coach compliance view.

### Priority 3 - Insight & engagement
10. **Weekly recap** for players (and a coach version per client/team).
11. **Trends & nudges** on hexagon axes and Video Lab scores.
12. **Badges & milestones** tied to real training behaviors.
13. **Teams/groups**: team space, attendance, Drill of the Day, threshold/leaderboard challenges.
14. **Daily readiness check-in** (green/yellow/red) adjusting Today's Plan intensity.
15. **Player onboarding quiz** -> personalized plan.

### Implementation notes
- Keep everything in the JSON store with additive, backward-compatible migrations (bump schema version like existing `migrate_state`).
- Broadcast updates over the existing SSE `/api/events` so coach and player views stay live.
- Charts: inline SVG (the hexagon renderer already shows SVG is fine) - no chart libraries needed.
- Keep CI green: `cargo test --manifest-path rust-core/Cargo.toml` and `node --check js/app.js`.
- Keep Haikyuu references light and fun; coaching content should stay well-sourced.

---

## 5. User Reviews: Likes vs. Dislikes

*Based on recurring themes in Reddit threads (r/personaltraining, r/Myfitnesspal, r/Hevy, r/strongapp, r/fitbod, r/Strava, r/whoop, r/ouraring, r/ProductivityApps, r/habitica) and App Store review summaries, checked Dec 2026. These are patterns, not a formal survey.*

| App | What users love | What users complain about |
| --- | --- | --- |
| **ABC Trainerize** | Built-in exercise library; client tracking with all metrics in one place; workouts, weigh-ins, check-ins, habits and goals together; useful for online coaching | Bugs and clunky editors; "overpriced for what you get"; ignored feature requests; limited look/branding customization; hard to get clients to actually use the app; client-side crashes, freezes, sync problems (Apple Watch, food imports), booked sessions not loading after updates; limited room for educational content (PDFs/videos) |
| **Streaks** | Simple, clean, "perfect balance between simplicity and functionality"; auto-tracking via phone data; widgets and Apple Watch check-off | Wants even more customization; limited to Apple devices |
| **Habitify** | Cross-platform sync, clean design, fast support | Free tier capped (3 habits); rigid scheduling (hard to set "2 times per week" without fixed weekdays); sync issues between platforms after updates |
| **Habitica** | Game loop keeps some users consistent; mixes habits and to-dos; parties and challenges | "Way too complicated"; RPG layer doesn't click for everyone; gamification feels like too much upkeep |
| **MyFitnessPal** | Huge food database, easy logging for long-time users, free tier still usable | Basic features moved behind paywalls over time; constant premium pop-ups and ads; disliked redesigns that broke familiar layouts; glitches showing wrong daily totals |
| **Apple Fitness** | Rings are instantly readable and motivating; seamless Watch sync; simple navigation | Awards/badges sometimes fail to register earned goals; some find rings pointless or guilt-inducing; sensor accuracy issues |
| **Hevy** | Easy to use, generous free tier, Apple Watch without extra subscription, social feed | Built-in exercise library too small for some; limited control over rest timers per set; Pro value questioned |
| **Strong** | Fast, minimal logging; loyal long-term users | Big redesign upset users; Apple Watch glitches; slow updates in the past |
| **Fitbod** | Personalized generated workouts, good for people who don't want to plan | Suggests the same workouts repeatedly; buggy behavior in recent months; subscription required |
| **Strava** | Social side, clubs, segments/PRs ("mini race against myself"), years of history | More features moved behind subscription over time (incl. PRs reportedly); subscription pushed hard; API restrictions |
| **WHOOP** | Recovery/strain guidance, liked by switchers from Oura | Expensive yearly membership without owning the device; rising prices; heart-rate reliability complaints |
| **Oura** | Sleep and readiness insights, plain guidance | Subscription on top of expensive hardware; data hidden when membership lapses; price and battery complaints |

### Recurring patterns
**Likes (keep these):**
1. **Simple, glanceable progress**: Apple Rings, Streaks' clean UI, Strava segments.
2. **Fast, low-friction logging**: Strong/Hevy speed, MyFitnessPal database, Streaks auto-tracking.
3. **Everything in one client view** for coaches: Trainerize's client metrics, habits, check-ins.
4. **Social and shared motivation**: Strava community, Habitica parties, Trainerize groups.
5. **Long-term history and trends**: Strava's decade of data, progress graphs.

**Dislikes (design against these):**
1. **Paywalling basics and spammy upsells**: MyFitnessPal, Strava, Oura/WHOOP subscriptions.
2. **Bugs, crashes, and broken sync**: Trainerize, Habitify, Strong Watch, Fitbod.
3. **Clutter and complexity**: Habitica overload, MyFitnessPal ads/pop-ups, redesign churn.
4. **Rigid rules**: Habitify forcing fixed weekdays; streaks that punish rest days.
5. **Repetitive or wrong suggestions**: Fitbod repeats; Apple awards not registering.
6. **Low adoption by clients**: Trainerize coaches struggle to get clients to use the app.

---

## 6. The 10 Core Features of CourtRank

Rule: **no more than 10 core features.** Each packs several proven winners and is designed to avoid the top complaints above. Everything else (Roster, Chat, Draft Planner, Haikyuu Index) stays under More tools.

| # | Core feature | Side | Combines winners from | Avoids these pain points |
| --- | --- | --- | --- | --- |
| 1 | **Clients & Finances Hub** | Coach | Trainerize client management + packages | Bugs, overpriced tiers, scattered data |
| 2 | **Private Lesson Manager** | Coach | Trainerize programs/templates, session notes, check-ins | Clunky editors, missing educational content |
| 3 | **Teams & Group Training** | Coach | Trainerize groups/challenges/WOD, Habitica parties | Low client adoption, complexity |
| 4 | **Coach Homework & Progress View** | Coach + bridge | Trainerize habit assignment + compliance graphs | Clients not using the app |
| 5 | **Player Today: Solo Plan** | Player | Fitbod adaptive plans, NTC guided programs, onboarding quiz | Repetitive suggestions, clutter |
| 6 | **Fast Drill Logger** | Player | Hevy/Strong speed, MyFitnessPal quick logging | Clunky logging |
| 7 | **Volleyball Rings, Streaks & Habits** | Player | Apple Rings, Streaks, Habitify | Rigid schedules, streak punishment |
| 8 | **Self-Check Hexagon Progress** | Player | Existing hexagon, Apple trends, weekly digests | Badges not registering |
| 9 | **Video Lab Form Feedback** | Player + Coach | Existing 100-point rubric, Trainerize progress, before/after | Broken analysis, unclear feedback |
| 10 | **Weekly Recap & Light Motivation** | Both | Strava kudos, Trainerize badges, MyFitnessPal digests | Over-gamification, spammy notifications |

### 1. Clients & Finances Hub (Coach)
One place to manage **every** client and how each one is billed, plus the full business picture.

**Client records**
- Client list with type: private lesson client, team/group, corporate/organization, online/video-analysis client.
- Per client: contact note, position/level, billing model(s), rate, status (active / paused / ended), last session date, payment status, follow-up flag.

**Multi-model client billing** (a client can use more than one model)
1. **Monthly recurring (MRR / subscriptions)**: monthly coaching or online-program subscriptions; auto-creates the monthly charge and tracks paid/pending.
2. **Usage-based / AI compute**: Video Lab analysis credits or compute-cost pass-through; log analyses used per client, price per credit or cost + markup.
3. **Hours of work per week (hourly / weekly retainers)**: hourly rate x hours logged per week, or fixed weekly retainer; feeds "hours worked per week".
4. **Per-session / private lesson packs & private tutoring**: single sessions, 5-packs, 10-packs, tutoring blocks; sessions total / used / remaining, renewal reminder at 1-2 left.
5. **Group / team / corporate jobs & contracts**: fixed-fee or per-session contracts for teams, clubs, schools, camps, corporate events; contract total, installments, due dates.

**Payments**
- Status per charge: paid / partial / pending / overdue, with due date and payment history.
- Simple printable invoice/receipt per charge or pack.

**Revenue & business analytics (multiple graphs)**
- **Headline numbers**: MRR, ARR / trailing 12-month revenue, annualized run-rate, monthly revenue vs monthly goal, **net margin after AI compute costs**.
- **Graphs**:
  1. Revenue by billing model / stream (stacked bar or donut).
  2. 12-month ARR / MRR trend (line).
  3. Revenue by month (bar, with goal line).
  4. Hours worked per week vs revenue (dual-axis) and effective hourly rate.
  5. Paid vs pending vs overdue (stacked bar).
  6. Client breakdown: private vs team/group vs corporate (and per client).
- **Interactive and easy to edit**: click a month/segment to filter; filters for date range (month, quarter, 12 months, year), client, client type, billing model, and payment status; toggle streams on/off; edit or recategorize an entry straight from the chart view; charts update live via SSE.

**Expenses**
- Track all expenses next to revenue: equipment, gym/court rentals, travel, AI compute, software/subscriptions, insurance, marketing, other.
- Each expense: date, category, amount, business vs personal flag, receipt note.
- Expense graphs by category and by month; profit = revenue - expenses.

**Yearly Tax Split Estimator** (for solo personal training / LLC / small coaching company)
- Net profit (revenue - expenses) for the year (and year-to-date).
- Customizable set-aside percentages for **federal**, **NY state**, and **self-employment** tax (defaults editable by the coach).
- Shows: estimated tax per bucket, total tax reserve, **net take-home**, and quarterly reserve amounts.
- Clear label: *estimate only, not tax advice.*

**Pain points avoided**: no paywalls or upsells; no scattered spreadsheets; simple editable tables instead of clunky editors.

### 2. Private Lesson Manager (Coach)
- Lesson plan templates by skill/level; copy and tweak per client.
- "Draft lesson plan" from the client's weak hexagon axes + last Video Lab misses, using drills from `coaching.json`; coach edits before saving.
- Log a lesson: attendance, note, what improved, next focus; auto-decrements pack sessions.
- Attach drill videos/links as teaching material.

### 3. Teams & Group Training (Coach)
- Team space: roster, attendance, practice focus, team goals.
- **Drill of the Day** for the team; players check it off on the player side.
- Challenges: threshold ("team logs 5,000 passes this week", everyone wins) or friendly leaderboard.
- Team billing links to the Finances Hub (contracts/group fees).

### 4. Coach Homework & Progress View (Coach + bridge)
- Coach assigns between-lesson habits/drills (e.g. "50 wall passes daily").
- Player sees them at the top of Player Today; completion flows back to the coach.
- Per-client compliance %, hexagon change, Video Lab score trend.

### 5. Player Today: Solo Plan (Player)
- Short onboarding quiz (position, level, goals, equipment, minutes per day) -> personalized plan.
- Daily plan from weakest axes + Video Lab misses + equipment + time (10/20/40 min) + readiness check-in (green/yellow/red, one plain-English line).
- Rotates drills so plans don't repeat the same thing every day; drill cards show tips + demo video.

### 6. Fast Drill Logger (Player)
- One-tap / +/- steppers for reps, makes, misses; last session's number shown beside each drill.
- Optional rest timer; personal bests (vertical, serve streak, passing accuracy).
- Works offline-first against the local server; no ads, no upsells.

### 7. Volleyball Rings, Streaks & Habits (Player)
- Volleyball Rings: Touches, Drills, Conditioning/Mobility.
- Streaks with flexible goals ("3x per week" without fixed days) and streak-safe rest days.
- Micro-habits and a monthly calendar heatmap.

### 8. Self-Check Hexagon Progress (Player)
- Existing physical + technique hexagons, current vs previous overlay, growth axes highlighted.
- Trends with short nudges; rank (S/A/B+/B/R) computed reliably from stored data.

### 9. Video Lab Form Feedback (Player + Coach)
- Existing upload + pose tracking + 100-point rubric.
- Output: score, top 3 fixes, linked drills; score history; before/after clip comparison.
- Coach can review a client's clip and add a note. Each analysis can count as a usage credit in Finances.

### 10. Weekly Recap & Light Motivation (Both)
- Player recap: sessions, rings closed, streak, hexagon changes, best clip.
- Coach recap: lessons delivered, homework compliance, revenue vs goal.
- A few meaningful badges tied to real training; optional kudos from coach/teammates. Light touch, no spam.

### Build order suggestion for Antigravity
1. Clients & Finances Hub (billing models, payments, graphs, expenses, tax estimator)
2. Private Lesson Manager + Coach Homework bridge
3. Player Today + Fast Drill Logger + Rings/Streaks
4. Self-Check progress + Video Lab feedback polish
5. Teams & Group Training + Weekly Recap

---

## Sources
- ABC Trainerize features: https://www.trainerize.com/features/ ; https://www.trainerize.com/llm-info/ ; https://www.trainerize.com/pricing/
- Habit trackers compared: https://griply.app/compare/best-habit-tracker-apps ; https://rivalivo.com/blog/habit-tracking-apps
- MyFitnessPal Premium features: https://support.myfitnesspal.com/hc/en-us/articles/360032625951
- Apple Fitness summary: https://support.apple.com/guide/iphone/see-your-activity-summary-iph4c34a8a95/ios ; https://www.apple.com/apple-fitness-plus/
- Workout loggers: https://gymadapt.com/learn/best-workout-log-apps/ ; https://fitbod.me/blog/fitbod-vs-hevy-9-reasons-fitbod-beats-hevy/
- Readiness: https://kovrapp.com/blog/readiness-scores-compared-garmin-apple-oura-whoop/
- Onboarding/ads: https://elma.sh/blog/ai-fitness-app-marketing-simple-apps-win ; https://lifecyclearchitect.com/guides/onboarding-optimization-for-fitness-apps/
- CourtRank: https://github.com/hudsonkhanathon/courtrank (README.md, GROKBOT.md)
- User reviews: Reddit threads in r/personaltraining, r/ProductivityApps, r/Myfitnesspal, r/Hevy, r/strongapp, r/fitbod, r/Strava, r/whoop, r/ouraring, r/habitica; App Store review pages for Streaks, Habitify, ABC Trainerize, Apple Fitness.

---

## 7. Platform & Accessibility Requirements (Mac, Apple Ecosystem & Accessibility First)

CourtRank must be built **Mac & Apple-first** and **accessible by default** across both the Coach Hub and Player Self-Training Web/App experience:

1. **Native macOS & Apple Silicon First**
   - Preserve and build on CourtRank's native macOS desktop app (`desktop/macos/CourtRankDesktop.swift`), zero-dependency Rust core (`rust-core/`), and local Apple Vision pose engine (`scripts/pose_analyzer.swift` -> `bin/courtrank-pose`) so coaches run fast, private, offline-capable video analysis directly on Mac (Apple Silicon M-series hardware acceleration via Metal / CoreML / Vision).
   - Support standard macOS UX conventions: native keyboard shortcuts, menu bar actions, drag-and-drop `.mov` / `.mp4` video import from Finder/Photos/AirDrop, and clean multi-window / split-view support.
2. **Apple Ecosystem Continuity (iPhone, iPad, Apple Watch & Apple Health/Fitness)**
   - Player web app (`Player Today`) must work seamlessly in Safari on iPhone, iPad, and Mac (responsive PWA / Add-to-Home-Screen ready) with iCloud / AirDrop-friendly clip uploads from iPhone camera roll.
   - Align rings, daily goals, and conditioning metrics with Apple Fitness / Apple Health patterns (HealthKit integration path for iOS/Watch workouts, heart rate/active energy, and rest-day-safe rings).
   - Native `.mov` (HEVC/H.264) and iPhone 60fps/120fps slow-motion video support out of the box without manual transcoding.
3. **Accessibility Built In (WCAG 2.2 AA + Apple Accessibility)**
   - **VoiceOver & Screen Readers:** Proper semantic HTML/ARIA roles on web and native SwiftUI/AppKit accessibility labels on macOS, including text/audio descriptions for every chart, hexagon radar score, ring, and video feedback cue.
   - **Dynamic Type & Zoom:** Full support for system text scaling, legible typography, and layouts that never break at 200% zoom or large text sizes.
   - **Color & Contrast:** WCAG AA contrast ratios (4.5:1+ text, 3:1+ UI/charts), never relying on color alone for status (pair green/yellow/red readiness, paid/overdue billing, and good/bad video cues with icons and text labels), plus full macOS Light/Dark Mode and High Contrast support.
   - **Keyboard & Motor Access:** 100% keyboard-navigable controls, visible focus indicators, large touch targets (44x44pt minimum on iOS/iPadOS), and Voice Control / Switch Control compatibility.
   - **Reduced Motion & Audio/Visual Alternatives:** Respect `prefers-reduced-motion` / macOS Reduce Motion, and provide clear written cues alongside visual overlays and optional spoken audio feedback for drills and video reviews.
