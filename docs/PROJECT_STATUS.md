# Primal Color · Start here

## Workshop repeatability and public feedback

Named presets stay in the browser. Finished local Workshop entries can start the same seed with a different friendly rule. Feedback presents a public posting review and optional diagnostics. See [Playtest Log](PLAYTEST_LOG.md). The separate [results study](../post-match.html) uses sample data only. Choose a direction before integrating it into gameplay.

## Transfer experiments and mobile HUD

Build 3.49 expands [Playtest Log](PLAYTEST_LOG.md) timelines, separates manual limits from rally retries and compares finished Workshop runs with matched settings. Restore last test is opt-in and local. The troop balance meter keeps its width while Overdrive counts down (#64). No rule changes. Continue comparing friendly transfers before tuning arenas, tower identities or difficulty.

## Playtest analytics review

The [Playtest Log](PLAYTEST_LOG.md) defaults off. Local reports do not require a Cloudflare database. The Worker rejects remote reads and writes until the private D1 binding, production hostname and two independent secrets are configured. Keep private sync invite-only. Public analytics remain a later decision.

Tower Workshop → Apply to tests → Test arena launches an isolated solo run. Regular Play, Daily and online rules remain unchanged. Tower identity pairs the faster Forge and five-defender Prism with capped friendly rallies. Lab data now includes actual starting tower IDs to study #53 before adjusting spawns. Preserve the accessible Classic Triad start.

Through [PR #63](https://github.com/MickeyWilliamson/PrimalColor/pull/63) (`fb04a87`). Check [newer merges](https://github.com/MickeyWilliamson/PrimalColor/commits/main/) and [open issues](https://github.com/MickeyWilliamson/PrimalColor/issues) before planning work.

## Shipped milestones

- **Wave 1A ([PR #35](https://github.com/MickeyWilliamson/PrimalColor/pull/35)):** Cut Paper UI across menus, Settings, Field Guide, Bootcamp, and HUD; Twist title orbit; printed tower patterns; 6-cell Tape production timer; calm Start Screen.
- **Wave 1B–1D ([PR #36](https://github.com/MickeyWilliamson/PrimalColor/pull/36)):** Three Chapters (`I · Initiate`, `II · Tactician`, `III · Crucible`), 18 handcrafted arenas (6 original Chapter I IDs/saves preserved), 3 chapter-tuned Random generators, deterministic `Fixed` / `Tagged` (`pool`) / `Random` starts, 4/6 chapter unlock thresholds, isolated Dev unlock override (`5×` Settings title tap or `?dev=1`), grouped Online picker, and lifted `#event-toast`.
- **Arena Builder v1 + Wave 2A Mortar ([PR #39](https://github.com/MickeyWilliamson/PrimalColor/pull/39), [PR #40](https://github.com/MickeyWilliamson/PrimalColor/pull/40)):** Cut Paper Arena Builder behind Settings Dev Tools (`Forge`/`Prism`/`Bastion`/`Mortar`, walls, symmetry, `215u`/`88u` orbit-safe validation, local saves, JSON export, 1-tap playtest); Chapter II **Mortar (`⬠`)** over-the-wall landmark with rotating strongest-enemy targeting, range ring, MP sync, Field Guide entry, and Chapter Briefing modal (`i`).
- **Crash resilience & PC GPU stability ([PR #41](https://github.com/MickeyWilliamson/PrimalColor/pull/41)):** Self-healing RAF loop, Canvas2D `save`/`clip` unwinding + `contextlost` recovery, batched Forge dots/wall stripes, `maxClipDepth <= 1`, `2.6M` desktop backing-pixel cap, `SynthAudio` node cleanup + 24-voice cap, atomic active-cache `sw.js` (`primal-color-v3-37`), and Guest Prism beam fix.
- **Arena records ([PR #44](https://github.com/MickeyWilliamson/PrimalColor/pull/44))** — The selected arena shows which difficulties have been cleared. Stars, times and new bests use the chosen difficulty. Existing wins still count toward unlocks.
- **Ink buttons and Pocket Builder ([PR #46](https://github.com/MickeyWilliamson/PrimalColor/pull/46))** — The Dev Tools workspace includes grid-aligned Remix for all 18 arenas.
- **Balance Lab ([PR #49](https://github.com/MickeyWilliamson/PrimalColor/pull/49))** — Tap the Settings heading five times and open Balance Lab to watch or batch seeded duels and three-way rotations, replay a result or export JSON. See the [test guide](TESTING.md#balance-lab).

## Arena progression

PR #58 shipped the continuous carousel and restored the Tower Workshop from #55. The follow-up opens the first three handcrafted arenas by default, with chapter information beside Duel. Beat Chromatic Maze to open Citadel Crossfire. Test the continuous rail with a temporary profile. In title Settings tap the heading five times, then choose Preview chapter I, II or III. These previews never mark a briefing as seen. The one-at-a-time rule replaces the older four-win threshold for new profiles. Read [Testing](TESTING.md) for migration and review steps.

## Next up

1. **Arena Builder submission** — Opt-in Cloudflare `Submit Arena` → GitHub Issue.
2. **Wave 2B · Chapter III Landmark:** Diamond Overdrive Catalyst (`◆`).
3. **Wave 1E · Fair `Master` AI:** Day-1 unlock alongside Easy/Normal/Hard (zero economy cheats).
4. **Wave 4 · Prism Gauntlet:** 5-stage seeded roguelite run with between-match boons.
5. **Pre-v1.0 Launch Prep:** Promote Arena Builder out of Dev Tools (`?map=` links + Online custom maps) and integrate handmade audio/title assets.

The [Chapter I demo and accomplishment decisions](DESIGN_DECISIONS.md#chapter-i-demo) describe planned work. Hard currently awards three stars on every win.

## Arena Builder workspace

The Ink icons and Pocket layout were selected from [the #45 design review](https://github.com/MickeyWilliamson/PrimalColor/pull/45). Open Settings, tap the Settings heading five times, then open Arena Builder. Use Files to transfer JSON, Remix for a grid-aligned copy of any official arena, and Test for a local playtest. The builder remains under Dev Tools. Changes to drafts do not publish arenas.

## Watch list

- [iOS touch report #24](https://github.com/MickeyWilliamson/PrimalColor/issues/24) was not reproduced on follow-up. Revisit if it recurs.
- [Seeded duel baseline](https://github.com/MickeyWilliamson/PrimalColor/actions/runs/49453965367) saw first-slot wins of 7/12 on Classic Triad, 6/12 on Prism Nexus, and 10/12 on Chromatic Maze. Expand sample and swap sides before tuning.
- **Three-way baseline on #49** — All 18 arenas, Normal / Hard / Normal, Rotate, seed `primal`, 10 seeds. Hard won 206/540, the Normals won 144 and 178, and 12 timed out. The first nine seeds give each bot equal exposure to all three personalities. Hard won 181/486 there. Chromatic Maze had 19/8/3 slot wins across all ten seeds. Check equal bots with Balanced before changing starts.
- Physical-device verification and live [GitHub Pages](https://mickeywilliamson.github.io/PrimalColor/) checks remain separate from PR merges; installed PWAs update only after accepting the refresh prompt.

## Handoff

After a milestone merges, update this snapshot and link the PR. Record durable choices in [Design decisions](DESIGN_DECISIONS.md), player-facing changes in [CHANGELOG.md](../CHANGELOG.md), and test evidence on the PR. Keep future work in [Roadmap](ROADMAP.md).
