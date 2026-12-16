# Implementation plan

Proposed PR boundaries within [the four waves](ROADMAP.md). Start with one independently playable change. Review [status](PROJECT_STATUS.md), [architecture](ARCHITECTURE.md) and [testing](TESTING.md) first.

## Wave 1A Mobile menu review

**Decision to make** — How much background motion works on smaller screens? The current battle works reasonably well on a large monitor. Keep it as the desktop baseline. No removal or default change is approved.

1. Capture the existing menu on large desktop, portrait phone and landscape phone. Identify where troops, flashes or motion distract from controls or the title.
2. Compare the current phone menu with quieter motion and the themed backdrop alone. Treat these as options for review. Preserve room for title art and chapter controls.
3. Check Blank, Minimal, Normal and Vibrant in light and dark mode. Compare label contrast, tap targets, crowding and responsiveness. Record device or emulator and viewport.
4. Bring the comparison to the owner before choosing defaults. If a change is selected, verify cold start, return from Bootcamp or a match, Settings, room invites and actual match audio and simulation.

On the review branch only, open `?menu=b` for choreographed tower waves or `?menu=c` for orbiting shapes. Both use the existing Background preference. Blank and Minimal omit the study, Normal shows it and Vibrant increases the detail. Reduced motion freezes the added artwork. Compare with the plain URL for the existing AI battle. Neither study runs a menu simulation. Start a match to play normally.

The follow-up `?menu=studio` experiment compares three SVG wordmarks inside the orbit. Pieces compares the original towers with Offset, Tilt and Pattern and lets the reviewer switch troop silhouettes. The chosen treatment carries into play. Team assigns a distinct silhouette to each faction for the preview session. Mixed assigns one per troop ID. All choices are visual only. No artwork or default has been approved. Keep chapter and difficulty changes separate.

Open `?menu=paper` to compare Geometric, Cut paper and Maximal on the real setup controls. Ticker compares Original with Dashes, Tape and Sweep. All three use the same spawn progress in matches and hide on neutral or capped towers. The sample loops tier-one intervals with fixed counts. This review pairs the Cut paper logo with patterned towers and dots. Share a combination using the updated URL. Production defaults and the other review URLs remain available.

### Cut Paper interface review

The preferred direction combines the Cut Paper wordmark and setup, split landscape menu, patterned towers, Tape spawn indicator, dot troops and existing glow. Preserve the solid primary-color stripe behind the arena cards as a useful Memphis motif. Hide the native horizontal scrollbar and keep the carousel swipeable.

Open `?menu=kit` and choose A (Stripe), B (Collage) or C (Comic). The same A/B/C buttons in Settings, Pause and the Field Guide update the active interface in place. Test the tutorial, command bar, troop counts and production indicators in a match. The URL tracks the interface choice, with no new saved preference. Only the comparison has these controls. Final interface selection and the default background battle remain open.

The focused `?menu=collage` preview keeps B's Settings, HUD and tutorial. It adds round red close buttons, printed menu icons and offset Field Guide panels with upright text. Grid is the starting Field Guide design. Twist combines Lift’s angled letters with Tuck’s short blue L and keeps the second O clear of its foot. Compare Twist, Tuck and Lift on the menu. The previous arrangement remains available via `layout=original`. Normal and Vibrant show the patterned lettering. Minimal and Blank remove patterns from the letters and backing, along with the orbit. The URL retains the spacing and guide choices (`layout` and `cards`). Earlier explicit `logo=solid` and `logo=pattern` links still open the manual texture comparison.

Orbit review (`?menu=collage&layout=twist&orbit=review`) replaces the lettering switch with 1× and ¼× playback and a position slider. Scrub to hold the orbit or tap the active speed to pause. Review all three shapes turning around both edges in Normal and Vibrant. The title scales to leave room for the shapes. Each trail crosses the lettering plane independently of its leading shape. Minimal and Blank omit motion. Reduced motion starts paused. The review controls have no effect on gameplay or saved preferences.

On the focused review, look for a solid yellow handle whenever the arena carousel, Settings or Field Guide overflows. Drag the handle, tap the track or use the keyboard arrows, Page Up/Down, Home and End. Native scrolling remains available. Check the track stays behind the handle at both ends and the scrollbar disappears when the content fits. No production default is selected.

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
