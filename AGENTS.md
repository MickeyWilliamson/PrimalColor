# Primal Color
Read [the GDD](https://docs.google.com/document/d/1osJQZwY6F-NxR0t57nQHkHnE5AT4oIfMzhg5Fmk49Hw/edit) when available. Current Build describes shipped mechanics. Roadmaps are proposals. If code differs, flag it and verify before changing rules.

Keep the deployed game static, offline-capable and playable without npm. Use ES modules and procedural assets. Keep rules in src/sim, drawing in src/render and gestures in src/input. Extract responsibilities when touching related code. Preserve multiplayer determinism and update sw.js for new production modules.

Work on a branch. Link the issue, explain visible changes, run relevant checks in docs/TESTING.md and distinguish emulation from physical playtests. Keep personal playtester details out of GitHub. Update CHANGELOG.md and docs when behavior changes.
