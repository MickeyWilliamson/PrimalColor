# Primal Color changes

## Unreleased
- Drag from an upgrade badge without spending troops. Improve muted HUD contrast and explain Mortar caps and Purple Siphon. Test chapter progression in an isolated temporary profile.
- Add Balance Lab to title-screen Dev Tools. Watch AI play, compare opponents across swapped starts, replay a result and export a JSON report. Match difficulty and saved records are unchanged.
- Refresh the menu icons and the Arena Builder in Dev Tools. Tap or drag pieces, edit wall ends, change rules beside the tools, undo or redo, test a draft, and transfer JSON through Files. Remix aligns editable copies of all 18 arenas to the grid. Official arenas and existing saves are unchanged.
- Mark cleared difficulties on the selected arena. Show stars, times and new bests only for the chosen difficulty. Existing wins still count toward chapter unlocks.
- Harden runtime crash resilience and PC GPU stability: make the `requestAnimationFrame` loop self-healing with throttled recovery, unwind Canvas2D `save`/`clip` state cleanly in `finally` on any render error, handle `contextlost`/`contextrestored` GPU resets, eliminate nested territory `ctx.clip()` calls (`maxClipDepth <= 1`), batch Forge halftone dots and obstacle hatch stripes, cap desktop backing-canvas resolution to 2.6M pixels, fix portrait `MAX` pill orientation, harden `SynthAudio` (skip suspended-context voice pileups, disconnect ended nodes, cap active voices, rate-limit bursts), serve precached PWA modules atomically from the active cache to prevent mixed-version tabs, and fix multiplayer Guest Prism beam snapshot coordinates.
- Fix a render crash when selecting or hovering a Mortar tower and upgrade Mortar targeting to prioritize the strongest enemy tower in range while rotating targets (never camping one tower when multiple enemies are in range).
- Add the Chapter II **Mortar (`⬠`)** landmark: a Cut Paper Pentagon tower with slower troop growth that lobs arcing color shells straight over barrier walls to chip nearby enemy garrisons (2–3 troops, never solo-capturing), complete with range preview, ground shadows, procedural synth SFX, AI awareness, Online Host/Guest sync, Field Guide entry, Chapter II/III maps + Random generators, and Arena Builder placement.
- Add a one-time Cut Paper **Chapter Briefing** modal (plus a compact `i` button beside the chapter switcher) explaining Tagged Starts, Random Starts, and chapter landmarks.
- Add a Cut Paper Arena Builder behind Settings Dev Tools (`Dev: Arena Builder`, revealed with 5 taps on the Settings title or `?dev=1`) with tower types (Forge/Prism/Bastion/Mortar), barrier walls, Fixed/Tagged/Random spawn rules, symmetry mirroring (`Mirror H`, `Mirror V`, `3-Way`), orbit-safe spacing validation (`215u` tower clearance, `88u` wall clearance, path reachability), local save slots, JSON export, and instant one-tap Playtest with Back-to-Builder return.
- Group solo arenas into three chapters (`I · Initiate`, `II · Tactician`, `III · Crucible`) with 12 new handcrafted arenas (18 total) and three chapter-tuned procedural Random generators.
- Add three deterministic spawn rules: Fixed starts in Chapter I, Tagged starts (shown with dashed gold rings) in Chapter II, and well-spaced Random starts in Chapter III.
- Unlock Chapter II after beating 4 Chapter I arenas and Chapter III after beating 4 Chapter II arenas, plus a hidden `Dev: Unlock All Chapters` override in Settings (tap the Settings title 5 times or load with `?dev=1`) stored separately from earned progress.
- Group Online Room arena selection by chapter (all 18 arenas + 3 chapter Random generators available regardless of solo unlocks) and draw Daily Challenges across all three chapters.
- Lift the event toast above overlays so start-screen, settings, and post-match notifications always appear cleanly.
- Replace the title battle with a Cut Paper menu. Twist uses patterned lettering and a layered orbit on Normal and Vibrant, or a solid static title on Minimal and Blank. Reduced motion freezes the orbit.
- Carry the paper styling into Settings, the Field Guide, Bootcamp and the match controls. Use yellow scroll handles where content overflows.
- Give towers distinct printed patterns and a six-cell production timer. Keep troop dots, glow, capture rules, balance and arena geometry unchanged.
- Added contributor guidance and a playtest process.
- Fit the tutorial camera below the instruction card and correct the six-step counter.
- Keep normal tower size during training. Replace the touch overlay with browser checks and GitHub screenshots.
- Refer to marked towers and named controls across screen orientations.
- Center Bootcamp between controls, adapt base spacing, and coach one objective at a time with six progress dots.
- Scroll phone settings independently of the header and actions. Keep tutorial orbits clear of controls with consistent phone zoom across rotation.
- Show waiting updates on startup, revalidate app assets and keep refresh under player control.
- Increase light-mode contrast for supply lines, aiming paths, and tutorial arrows.
- Play at normal match speed throughout. Give the Bootcamp launch cue more room by moving the four inner towers toward the center.
- Keep the battlefield visible while Bootcamp instructions change size between objectives.
