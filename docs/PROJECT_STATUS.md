# Primal Color · Start here

Snapshot on 16 December 2026, through [PR #35](https://github.com/MickeyWilliamson/PrimalColor/pull/35) (Wave 1A Cut Paper menu and gameplay art). Check [newer merges](https://github.com/MickeyWilliamson/PrimalColor/commits/main/) and [open issues](https://github.com/MickeyWilliamson/PrimalColor/issues) before planning work.

**Wave 1B–1D** ([PR #36](https://github.com/MickeyWilliamson/PrimalColor/pull/36)) adds Chapters I–III, 12 new handcrafted arenas (18 total, preserving all 6 existing Chapter I IDs and saves), fixed/tagged/random deterministic spawn rules, 3 chapter-tuned Random generators, a Cut Paper chapter switcher, and an isolated hidden Dev unlock override.

**Arena Builder v1** (branch `feat/arena-builder`, stacked on PR #36) adds a Cut Paper arena editor behind Settings Dev Tools with orbit-safe tower/wall clearance validation (`215u` / `88u`), symmetry mirroring (`Mirror H`, `Mirror V`, `3-Way`), Fixed/Tagged/Random spawns, local save slots, JSON export, and one-tap Playtest looping. Share links and opt-in Cloudflare repo submission are planned for the follow-up PR. Physical-device checks and post-merge verification remain separate. See [remaining proposals](DEVELOPMENT_PLAN.md#remaining-wave-1-proposals).

## Current build

- Three chapters of handcrafted arenas (18 total: 6 Fixed in Chapter I, 6 Tagged-Start in Chapter II, 6 Random-Start in Chapter III), three chapter-tuned random generators, daily challenges across all chapters, duels, 1v1v1 play and online rooms (all 18 arenas + 3 random generators grouped by chapter). Players use the same normal match speed. Overdrive and zone bonuses still affect troops.
- Bootcamp has six contextual lessons. Match the coaching prompt to the input device, keep towers steady through captures and leave room for orbiting troops. Preserve landscape Settings scrolling and visible rally paths in light mode.
- The installed app checks for updates and lets the player refresh. A merge alone does not confirm a particular device has the new build.
- GitHub Actions runs Playwright, seeded duels, and deterministic chapter/spawn checks. Cloudflare posts previews on PRs when deployment succeeds. Use the preview tied to the latest commit. The [live game](https://mickeywilliamson.github.io/PrimalColor/) is for post-merge checks.

## Watch list

- [iOS touch report #24](https://github.com/MickeyWilliamson/PrimalColor/issues/24) was not reproduced on follow-up. Revisit if it recurs. Ordinary playtest notes are enough.
- [Seeded duel baseline](https://github.com/MickeyWilliamson/PrimalColor/actions/runs/49453965367) saw first-slot wins of 7/12 on Classic Triad, 6/12 on Prism Nexus and 10/12 on Chromatic Maze. Repeat runs of the same seeds are not independent evidence. Expand the sample and swap sides before tuning.
- Existing 6 arenas are preserved as Chapter I (`chapter_1`) with original IDs and progression intact, bringing the total to 18 handcrafted arenas across Chapters I–III.

## Handoff

After a milestone merges, update this snapshot and link the PR. Record durable decisions in [Design decisions](DESIGN_DECISIONS.md), player-facing changes in the [changelog](../CHANGELOG.md) and test evidence on the PR. Keep future work in the [roadmap](ROADMAP.md).
