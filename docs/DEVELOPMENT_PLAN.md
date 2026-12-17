# Implementation plan

PR boundaries within [the roadmap](ROADMAP.md). Ship one independently playable slice per PR. Check [status](PROJECT_STATUS.md), [architecture](ARCHITECTURE.md), and [testing](TESTING.md) first.

## Shipped slices

| Slice | PR(s) | Delivered |
| --- | --- | --- |
| Wave 1A · Cut Paper UI | [#35](https://github.com/MickeyWilliamson/PrimalColor/pull/35) | Twist title orbit, calm Start Screen, printed tower faces, 6-cell Tape timer, paper scrollbars |
| Wave 1B–1D · Chapters & Spawns | [#36](https://github.com/MickeyWilliamson/PrimalColor/pull/36) | `Fixed` / `Tagged` (`pool`) / `Random` spawns, 18 arenas + 3 Random generators, 4/6 chapter unlocks, isolated Dev override, grouped Online picker |
| Builder v1 + Wave 2A Mortar | [#39](https://github.com/MickeyWilliamson/PrimalColor/pull/39), [#40](https://github.com/MickeyWilliamson/PrimalColor/pull/40) | Cut Paper Arena Builder (Dev Tools) with `215u`/`88u` validation; Chapter II Mortar (`⬠`) with rotating targeting, MP sync, Field Guide & Chapter Briefing |
| Runtime resilience | [#41](https://github.com/MickeyWilliamson/PrimalColor/pull/41) | Self-healing RAF, Canvas2D `save`/`clip` unwinding, GPU `2.6M` cap & batching, WebAudio caps, atomic `sw.js`, Guest beam fix |

## Upcoming PR slices

| Order | Slice | Implementation scope | Acceptance check |
| --- | --- | --- | --- |
| 1 | Builder v2 · Remix & Submit | Load any of the 18 official arenas into `arenaBuilderUI.js`; extend `worker/index.js` + opt-in Submit Arena modal → labeled GitHub Issue (with offline JSON copy fallback). | Official maps round-trip cleanly without mutating built-in definitions; validation passes; Worker endpoint & static fallback verified. |
| 2 | Wave 2B · Diamond Catalyst (`◆`) | Add neutral `catalyst` landmark in `src/config.js`, `src/sim/`, `towerArt.js`, `canvasRenderer.js`, `mpSession.js`, Field Guide, Ch. III maps/generator, and Builder. | Ownership flips, passive Overdrive rate, MP sync, AI awareness, and `test:spawns`/dedicated Node checks pass; verify both themes & viewports. |
| 3 | Wave 1E · Fair `Master` AI | Extend `src/sim/ai.js` with synchronized multi-tower dispatch, reinforcement, leader pressure, counter-raids, and landmark awareness; unlock Day 1. | Compare against Hard across new seeds and swapped seats (`npm run balance`); verify equal spawn rates/caps/costs in duels and 1v1v1. |
| 4 | Wave 2C · Overgrowth mutator | Larger overlapping Chromatic Zones with explicit stacking rules in `src/sim/`. | Determinism, readability in both themes, and MP sync verified without leaking into standard matches. |
| 5 | Wave 4 · Prism Gauntlet | 5-stage seeded roguelite run with 1-of-3 tactical boons between wins. | Verify seeded progression, boon isolation, defeat/restart cleanup, and zero leakage into solo/online modes. |
| 6 | Pre-v1.0 · Public Builder & Assets | Promote Arena Builder out of Dev Tools, add `?map=` shareable links + Online custom maps, and verify drop-in handmade audio/title assets. | URL round-trip, validation rejection of tampered payloads, Online Host/Guest custom map sync, and offline PWA cache check. |

## Review and release

Run the fast Node suites (`test:spawns`, `test:builder`, `test:mortar`, `test:resilience`) first, then Playwright (`npm test`) and `npm run balance -- 30` when relevant. Report automated coverage, remaining physical-device checks, and the Cloudflare preview URL on the PR. After merge, update [Project status](PROJECT_STATUS.md) and verify the live GitHub Pages build separately.
