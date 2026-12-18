# Gameplay roadmap

Aligned with [Game design](GAME_DESIGN.md) and the GDD `Gameplay Depth & Builder Plan`. See [Project status](PROJECT_STATUS.md) for shipped PRs and [Implementation plan](DEVELOPMENT_PLAN.md) for PR slices.

## Arena progression

PR #58 replaced the switcher and four-win rule below with a continuous carousel. The first three handcrafted arenas are available from the start. Beat the furthest unlocked handcrafted arena to open the next. Random cards accompany their chapters and remain optional. Existing chapter access carries forward.

## Shipped foundation

- **Wave 1A (Shipped · PR #35):** Cut Paper UI, responsive Twist title orbit, calm static backgrounds (`Blank`/`Minimal`/`Normal`/`Vibrant`), Light/Dark themes, printed tower patterns, and 6-cell Tape production timer.
- **Wave 1B–1D (Shipped · PR #36):** Compact `I · II · III` chapter switcher, 18 handcrafted arenas + 3 chapter Random generators, 4/6 chapter unlock thresholds, isolated Settings Dev Tools unlock, and Chapter Briefing modal (`i`).

| Chapter | Start rule | Progression | Map character | Landmark |
| --- | --- | --- | --- | --- |
| I · Initiate | Fixed | Unlocked Day 1 | Predictable, balanced starts | Core Rule of 3s |
| II · Tactician | Tagged (`pool`) | 4 Chapter I wins | Shuffled tagged starts, asymmetric layouts & walls | **Mortar (`⬠`)** *(Shipped)* |
| III · Crucible | Random | 4 Chapter II wins | Well-spaced random starts, open & maze extremes | **Diamond Catalyst (`◆`)** *(Planned)* |

- **Wave 2A · Mortar (`⬠`) + Arena Builder v1 (Shipped · PR #39–#41):** Chapter II Mortar Pentagon landmark (lobs over walls, rotates strongest enemy targets, never solo-captures), Cut Paper Arena Builder behind Dev Tools (`215u`/`88u` spacing guardrails, symmetry, local saves, JSON export, 1-tap playtest), and runtime crash/GPU resilience hardening.

## Planned sequence

### 1. Arena Builder v2 · Remix & Submit *(Next)*
Load any of the 18 official arenas directly into the Builder to remix, plus a developer-facing **Submit Arena** button using the existing Cloudflare Worker → GitHub Issue pipeline.

### 2. Wave 2B · Chapter III Landmark & Overgrowth
- **Diamond Overdrive Catalyst (`◆`):** Neutral landmark in Chapter III with slower troop generation that passively charges its owner's Overdrive meter while held (simulate exact charge rate before tuning).
- **Overgrowth mutator:** Periodically spawns larger, overlapping Orange, Green, and Purple zones; define stacking rules before tuning.

### 3. Wave 1E · Fair `Master` AI
Unlocked **Day 1** alongside Easy, Normal, and Hard under identical economy rules (no production or cap cheats). Coordinates multi-tower attacks, chains supply lines, pressures the leader in 1v1v1, counter-raids depleted senders, and accounts for Mortar/Catalyst landmarks.

### 4. Wave 4 · Prism Gauntlet
Five escalating seeded stages. Pick one of three tactical boons between victories without leaking modifiers into standard matches. Online tournaments remain separate from the solo run.

### 5. Pre-v1.0 Public Launch Prep
Promote the Arena Builder out of Dev Tools for all players with reproducible `?map=` shareable links and Online Room custom map support, plus drop-in handmade audio and title assets.

## Parked ideas

- **Hexagonal Relay Hub:** Replaced by Mortar (`⬠`) for Chapter II; kept as a future custom/landmark candidate.
- **Fog Garrisons:** Hide enemy troop counts until adjacency (candidate mutator or optional challenge).
- **Unfair difficulty:** Revisit only if Master playtests feel too easy — use disclosed structural handicaps (e.g., Tier 2 capital or 2 starting towers), never boosted spawn rates.
- **Later modes:** Vault landmark, Blitz, Sudden Death, asymmetric siege starts, Brawl Stars–style Daily Community Map rotation, and ranked online tournaments.
