# Primal Color · Start here

Snapshot on 15 December 2026, through [PR #33](https://github.com/MickeyWilliamson/PrimalColor/pull/33). Check [newer merges](https://github.com/MickeyWilliamson/PrimalColor/commits/main/) and [open issues](https://github.com/MickeyWilliamson/PrimalColor/issues) before planning work.

**Wave 1A** — [PR #35](https://github.com/MickeyWilliamson/PrimalColor/pull/35) contains the Cut Paper menu, title orbit and gameplay artwork. Check the PR and deployment before treating the preview as live. Physical-device checks and post-merge verification remain separate. See [remaining proposals](DEVELOPMENT_PLAN.md#remaining-wave-1-proposals).

## Current build

- Six handcrafted arenas, random maps, daily challenges, duels, three-way play and online rooms. Players use the same normal match speed. Overdrive and zone bonuses still affect troops.
- Bootcamp has six contextual lessons. Match the coaching prompt to the input device, keep towers steady through captures and leave room for orbiting troops. Preserve landscape Settings scrolling and visible rally paths in light mode.
- The installed app checks for updates and lets the player refresh. A merge alone does not confirm a particular device has the new build.
- GitHub Actions runs Playwright and seeded duels. Cloudflare posts previews on PRs when deployment succeeds. Use the preview tied to the latest commit. The [live game](https://mickeywilliamson.github.io/PrimalColor/) is for post-merge checks.

## Watch list

- [iOS touch report #24](https://github.com/MickeyWilliamson/PrimalColor/issues/24) was not reproduced on follow-up. Revisit if it recurs. Ordinary playtest notes are enough.
- [Seeded duel baseline](https://github.com/MickeyWilliamson/PrimalColor/actions/runs/49453965367) saw first-slot wins of 7/12 on Classic Triad, 6/12 on Prism Nexus and 10/12 on Chromatic Maze. Repeat runs of the same seeds are not independent evidence. Expand the sample and swap sides before tuning.
- Confirm whether the six existing arenas count toward the target of 18 before commissioning new layouts. Keep existing map IDs and progression intact in the meantime.

## Handoff

After a milestone merges, update this snapshot and link the PR. Record durable decisions in [Design decisions](DESIGN_DECISIONS.md), player-facing changes in the [changelog](../CHANGELOG.md) and test evidence on the PR. Keep future work in the [roadmap](ROADMAP.md).
