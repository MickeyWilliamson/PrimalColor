# Playtest & verification checklist

Record version, device, orientation, mode, map or seed, expected result, actual result, and repetitions. Use the in-game feedback button. Ask permission before sharing a recording and omit personal names.

- **iPhone 16 Pro (Safari & Home Screen):** Double-tap empty space and a tower, drag, and open a menu. Rotate mid-tutorial and confirm every tower remains visible.
- **Pixel 10 Pro (Chrome & installed PWA):** Check all six Bootcamp lessons, chain attacks, cancellation, and offline reload after one online visit.
- **Windows PC (mouse):** Resize mid-match, check drag targeting, check Mortar shells/long matches for GPU stability, and host a duel with each phone (swap host and guest).

For friends and family, let a new player try without coaching. Note the first confusing action, time to first capture, and whether they could explain a loss. Swap sides on the same map and record both results.

## Touch issue #24
Currently unreproduced. Use the ordinary game or a PR preview. If it recurs, note the actions, device, orientation, and whether the menu still works in GitHub. No recordings required.

## Automated checks

Use Node 22 and Python 3. Run the fast deterministic Node suites first (seconds, zero browser overhead):

```bash
npm run test:spawns      # Chapter metadata, 18 arenas, Fixed/Tagged/Random determinism
npm run test:builder     # Arena Builder validation, 215u/88u clearance, save/JSON round-trip
npm run test:mortar      # Mortar targeting rotation, over-wall shelling, MP snap.mt sync
npm run test:resilience  # RAF/ctx unwinding, GPU cap, audio voice cap, atomic SW checks
```

For UI, canvas, or layout changes, run Playwright (`npm install`, `npx playwright install chromium webkit`, then `npm test`). Playwright uses a local Python server and simulated touch/desktop engines — always distinguish emulation from physical-device Safari/Chrome tests. On Windows, substitute `python` for `python3` if needed.

For balance or AI changes, run `npm run balance -- 30` (30 seeded Normal AI duels per map on the first three maps). Wins follow spawn slot order; mean seconds excludes draws and 240s timeouts. Reuse seeds across revisions and swap sides before tuning.

## Arena Builder workspace

Open Settings, tap the heading five times, then choose Arena Builder. Confirm the back button returns to the title and the real install prompt is the only source of an install button. In landscape, check the single command row, board edges, and controls with phone safe areas. Remix Citadel Crossfire, select Move, stretch one wall end and rotate. The guide should stay straight. Tap the status for full checks, then try Undo, Redo, Test and Back to Builder. Check that a tap dismissing a rule menu leaves the draft unchanged. Compare both themes and confirm portrait still puts the rules below the board.

## Balance Lab

From the title, open Settings and tap the Settings heading five times. Open Balance Lab. Choose an arena, chapter, all arenas or a valid locally saved builder map. A duel tests both start orders for each seed. Three-way matches rotate each of A/B/C through every starting slot. Each slot keeps its normal opening stagger. Balanced uses one common personality. Rotate cycles the three personalities by seed and keeps each bot's profile and random stream with it when swapping starts. Use multiples of three seeds in Rotate.

Start with equal difficulties for a map check. Compare P1/P2/P3 wins, then change one difficulty and repeat with the same seed. Use Watch first for the opening matchup. Run batch simulates at fixed steps in a worker. Stop keeps complete rotations. Percentages include unresolved games in the denominator, mean win time excludes them. The limit is 240 simulated seconds. Results are session-only. Replay a match before closing or export JSON for later analysis. Replays rerun the same setup, not a recording. The existing npm balance script remains a standalone Normal duel smoke test.

For the planned Chapter I demo, omit the dev entry, worker, assets and cache entries together. Limit the playable map catalogue and all alternate entry paths, separate demo saves and verify the offline cache. Keep one shared simulation.

## Temporary progress and gestures

From title Settings, reveal Dev Tools and choose Test progress. Chapter unlocks and first-visit briefings start fresh. The Daily streak is copied into memory. All wins during testing are temporary. Exit from Settings or the yellow title button, or reload to discard the profile. Verify earned chapters, Daily, records and Dev unlock return. Drag from an upgrade badge to another tower and verify a wave launches without upgrading. Cancel a touch, then tap the badge to upgrade. Check mute in both themes.

## Tower Workshop

Open title Settings, tap the heading five times, then use Tower Workshop. Builder → Rules and Balance Lab open the same editor. Original resets the draft. Apply to tests shares a snapshot with the next Lab run and Builder playtest. Closing without applying discards edits. Reload restores Original. Regular matches, Daily, online play, map files and saves never receive these rules.

- Tighter caps changes only production caps. Tower identity adds a five-defender laser minimum and swaps Forge and Prism production intervals. Upgrade cost must leave two troops. A custom profile can change cooldowns, range, block frequency and launch speed.
- Offensive Momentum scales kills of rival orbiting defenders in direct combat. A 2× setting awards 1 instead of 0.5. Neutral, transit, beam and Mortar kills and Overdrive rules stay unchanged. The optional transfer limit reserves room for friendly waves in flight at dispatch. Production or later captures can still cause overflow.
- With Compare against Original, each map and seed uses the same bots, starts and random streams in both groups. Stop retains complete paired rotations. Select Chromatic Maze or Solar Orbital to test Shift alone with the Original profile. Shift moves the western Prism pair to x=720 or x=615 respectively. Builder Remix snaps copies to the editor grid. Keep map and profile comparisons separate to isolate effects.
- The results show wins by first Prism owner and first simultaneous pair owner out of games where those milestones occurred. Cap share counts owned tower time at or above cap. For the first wave launched at a rival per game, track loss of that source and capture of that target by a third party within 10 seconds. Siphons count payouts by color. Use the JSON rows for details. Single runs retain the v1 summary. Comparisons use v2 with separate arms (0 original, 1 test). No causal inference from win associations alone.

## Arena progression

Start a temporary profile with the unlock override off. Classic Triad, Prism Nexus, Chromatic Maze and Random · Initiate are available. Tap the info icon beside Duel for the selected chapter. Check that the selector has no extra chapter row. Swipe across all 21 cards and tap the Citadel Crossfire lock. It requires Chromatic Maze. Beat the furthest open official arena on any difficulty in either solo mode to open the next one. Replay, loss, random and out-of-order wins must never skip the next arena. Daily and Online keep independent access. Verify an older save that earned Chapter II with four wins still enters Split Ridge.

In Dev Tools choose Preview chapter to repeat the introduction without consuming it. Wins on Primal Chaos and Bastion Drift open a briefing over results the first time the corresponding new chapter is earned. Dismiss it to replay, enter the next arena or return to the menu. Test both themes, landscape down to 568 × 320, portrait and desktop. Check upgrade costs, both control tabs and the four troop caps in Field Guide and verify the values refer to production across tiers I / II / III. Builder experiments remain separate.

## Human playtesting

- Run the four quick suites and the balance smoke test, followed by Playwright including `tests/play-log.spec.js`. Check both themes, portrait, landscape and desktop. The landscape results dialog should stay vertically centered with all actions visible.
- Start with a fresh browser origin and verify that no game report is stored before opting in. Check victory, defeat, restart and leaving via Main Menu. A pause is not a loss. A tutorial or AI Lab run should never generate a playtest. Test online results separately.
- Check that restarting, replaying or leaving a Workshop test preserves the official save. Launch a normal game afterward. Check Tower identity and all four transfer choices on friendly and opposing towers, including simultaneous sources, production while troops travel, a lost inbound troop and an ownership change.
- Confirm that a JSON download respects filters and that turning off recording cancels pending uploads. Follow [private sync setup](PLAYTEST_LOG.md) for the staging smoke test. Never include real reports or codes in test artifacts.

- For #64 verify that starting and ending Overdrive leaves the troop bar and counts in place. Check three-digit counts, colorblind symbols and tip access at 411 × 918, small phones, landscape and desktop. See `tests/overdrive-hud.spec.js`.
- Test a match longer than 120 events, the 4,096-event overflow path, a filtered JSON download and the final territory sample. Restore a completed Workshop game after reload, change only its rule and confirm both games appear together. Changing one tower number should create a separate group.

## Feedback, saved profiles and seeded retests

Use a stubbed feedback endpoint for both consent paths. Confirm no POST occurs before public confirmation. Check that the optional author starts empty and that Builder names, preset labels and raw report bodies never appear in fallback URLs. Save two Workshop drafts, reload and change one. Confirm the other, official progress and menu selection survive a matched-seed run. See `tests/workshop-rematch.spec.js`.

Open `post-match.html` directly to compare A (territory chart) and B (turning points). Switch outcomes, scrub or play the chart, and select a moment. Check both themes in portrait, landscape and desktop. This separate study has no game entry point or access to saved results.
