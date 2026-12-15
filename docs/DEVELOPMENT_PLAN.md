# Implementation plan

Proposed PR boundaries within [the four waves](ROADMAP.md). Start with one independently playable change. Review [status](PROJECT_STATUS.md), [architecture](ARCHITECTURE.md) and [testing](TESTING.md) first.

## Wave 1A Calm start screen

**Outcome** — A player sees the selected background and existing controls without an automated match running behind the title.

1. Trace start-screen initialization, the idle simulation loop and return-to-menu cleanup in src/main.js. Identify which canvas layers depend on a simulation.
2. Keep the themed backdrop and existing title. Remove menu-only battle updates and drawing. Preserve the AI simulation used by tests and active matches.
3. Exercise cold launch, leaving Bootcamp, returning from a match, opening Settings and joining a room by link. Check all four backdrop settings in both themes on phones and desktop.
4. Verify that no unattended troops, capture effects or match audio continue on the menu. Start a real match and confirm simulation, sound and controls resume. Attach screenshots and a preview to the PR.

Leave chapter controls, new art and difficulty changes for later PRs.

## Remaining Wave 1 proposals

| Slice | Implementation | Acceptance check |
| --- | --- | --- |
| 1B · Spawn rules | Define chapter metadata and fixed, pool and random selection in src/sim/maps.js. Default existing content to fixed. | Identical seed and mode yield the same starts. Verify distinct valid slots, wall clearance, two and three seats, daily replay and guest agreement. |
| 1C · Progress | Add chapter access in src/sim/progress.js. Isolate the developer override from earned progress. | Old saves load, disabling the override restores earned access, and new chapter thresholds are agreed before release. |
| 1D · Selection and content | Add the chapter switcher and generators incrementally. Preserve IDs. | Check small screens, locked states, keyboard and touch, room setup and per-map balance. Confirm the map inventory before adding content. |
| 1E · Master | Extend src/sim/ai.js with coordinated dispatch, reinforcement and counter-raids. | Compare against Hard across new seeds and swapped positions. Confirm equal production and costs. Report results for duels and three-way play separately. |

## Later milestones

- **Wave 2** — Implement and test one landmark at a time. Cover ownership changes, missing rally destinations, routing loops, overlapping effects and online sync.
- **Wave 3** — Build a shared validation and serialization layer before the editor. Round-trip a map through playtest and share. Keep submission a separate opt-in action.
- **Wave 4** — Verify seeded progression, boon choices, defeat and restart without leaking modifiers into regular matches.

## Review and release

Run the relevant automated checks. Report what they cover, remaining physical-device checks and preview URL. Keep work on a branch until reviewed. After merge, update [status](PROJECT_STATUS.md) and verify the live build separately.
