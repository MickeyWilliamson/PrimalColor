# Design decisions

## Tutorial layout
Keep all six towers and lessons. Chain attacks need several targets. Preserve match zoom. Center the lesson between the coaching prompt and controls. Choose home-base spacing at entry and keep coordinates stable during rotation so waves stay on course. Verify visibility after rotation and changing steps.

## Testing
Keep browser automation and Node tests outside the deployed game. Run fast deterministic Node suites before Playwright. Compare seeded duels with observed play before adjusting balance; a high timeout count can hide a starting-position advantage.

## Chapter I demo

Plan a standalone, offline Chapter I release with Bootcamp, arena progression and mastery. Give players a locked preview of later content with a Kickstarter link. Keep Chapters II and III unplayable even after the usual unlock threshold. Omit Arena Builder, developer tools and online play. Share the simulation with the full game, restrict the playable catalogue at every entry point and isolate demo saves and caches. See the [demo checks](TESTING.md#balance-lab).

## Arena accomplishments

Keep three goals distinct. A victory marks the arena cleared on that difficulty. The best time and speed stars reward faster wins on that same difficulty, including Hard. Mastery gets its own recognition so a slower win can still count toward it. Preserve earned clears and unlock progress. Decide the mastery condition, time targets and handling of existing automatic Hard stars before changing scoring. Keep the same economy and legal actions for every standard difficulty, including the planned Master AI.

## Title and gameplay readability
Use one responsive title layout with decorative motion independent of `GameSim`. Keep the patterned and plain Twist SVGs in `assets/brand`. The orbit scales with depth and splits trails at the lettering plane. Leave clearance for each silhouette as it passes the sides. Never change match geometry to fit the artwork. Never use the word "Memphis" in player-facing UI copy.

Keep unit dots and glow. Distinguish the three player tower types with dots (Forge), diagonal lines (Prism), and a grid (Bastion), plus a Pentagon bullseye for Mortar. Draw the 6-cell Tape production timer in front of each spawning tower, hiding it on neutral or capped towers. Keep text level on offset guide panels and show a solid yellow `paperRail` handle only when content overflows.

## Chapters, cards and spawns
Use **`Tagged`** as the player-facing label for Chapter II spawn slots (internal `spawnMode: 'pool'`). Show empty stars on open, unbeaten cards and a lock on unavailable ones. Keep chapter information beside Duel and numbers on the cards. Open the first three handcrafted arenas and use one carousel. Each handcrafted victory at the current limit opens one more arena. A chapter's Random card opens with its first arena. Grandfather earned chapter access and previously cleared arenas in those chapters. Show chapter introductions on unlocking and provide independent Dev previews. Keep the Dev unlock override stored separately from earned progress.

## Chapter II Mortar landmark (`⬠`)
Mortar is a neutral Pentagon objective that trades slower troop growth for long-range shells lobbed straight over barrier walls. Shells chip `2–3` garrison troops and never solo-capture (clamping enemy garrisons to `>= 1`). Targeting prioritizes the strongest enemy tower in range while rotating targets (`lastMortarTargetId`) so a Mortar never camps a single tower when multiple enemies are in range.

## Arena Builder v1
Keep the Builder behind Settings Dev Tools until Remix, Submit, and share links mature. Lock the bottom toolbar height so switching between Select, Tower, and Wall never jumps the canvas. Keep `Undo` and 2-tap `Clear` in the top bar away from thumb collisions. Enforce `215u` tower spacing, `88u` wall clearance, and NavGraph reachability so orbiting troops never clash inadvertently.

## Runtime resilience & PWA caching
Keep `requestAnimationFrame` self-healing with `try/catch/finally`, unwind Canvas2D `save`/`clip` depth on errors, keep `maxClipDepth <= 1` via analytical territory arcs, and cap desktop backing-canvas resolution to `2.6M` pixels to prevent GPU resets. Disconnect ended WebAudio nodes and cap active voices (24). Serve precached modules atomically from the active `CACHE_NAME` in `sw.js` so tabs never mix mismatched JS versions across updates.
