# Implementation plan

Proposed PR boundaries within [the four waves](ROADMAP.md). Start with one independently playable change. Review [status](PROJECT_STATUS.md), [architecture](ARCHITECTURE.md) and [testing](TESTING.md) first.

## Wave 1A Mobile menu review

The selected direction in [PR #35](https://github.com/MickeyWilliamson/PrimalColor/pull/35) uses Twist and the same responsive orbit on desktop and mobile. Setup sits beside the title in short landscape layouts. Normal and Vibrant animate, Minimal and Blank use unpatterned static lettering, and reduced motion holds the orbit still. The ordinary URL opens this design without a running AI match or review controls.

Verify a cold start and a return from Bootcamp or a real match. Check arena scrolling, the Grid guide, the red close buttons, Settings after rotation and the six-cell Tape timer. Compare both themes and all four backgrounds. Verify a room invite, solo offline reload, input and audio on physical devices. See [Testing](TESTING.md). Chapter selection, unlock rules and difficulty changes belong to later slices.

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
