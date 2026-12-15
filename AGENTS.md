# Primal Color

Start with [project status](docs/PROJECT_STATUS.md) and recent changes on main. For feature work, consult [game design](docs/GAME_DESIGN.md), [roadmap](docs/ROADMAP.md) and the [implementation plan](docs/DEVELOPMENT_PLAN.md). Treat milestones as context, not authorization to implement later waves. Scope each PR to the requested outcome. Keep the handoff current when milestones merge.

Read [the GDD](https://docs.google.com/document/d/1osJQZwY6F-NxR0t57nQHkHnE5AT4oIfMzhg5Fmk49Hw/edit) when available. Current Build describes shipped mechanics. Roadmaps are proposals. If code differs, flag it and verify before changing rules.

Keep the deployed game static, offline-capable and playable without npm. Use ES modules and procedural assets. Keep rules in src/sim, drawing in src/render and gestures in src/input. Extract responsibilities when touching related code. Preserve multiplayer determinism and update sw.js for new production modules.

Work on a branch. Link the issue, explain visible changes, run relevant checks in docs/TESTING.md and distinguish emulation from physical playtests. Keep personal playtester details out of GitHub. Update CHANGELOG.md and docs when behavior changes.

## Visual changes
For every change affecting UI, canvas rendering, overlays, menus, prompts, animations or other visible content, verify both light and dark mode before merging. Check phone portrait, landscape and desktop. Confirm all text, labels, icons, controls and interaction states remain legible against their actual backgrounds, including effects and translucent layers. Aim for at least 4.5:1 contrast for normal text and 3:1 for large text. Check wrapping, clipping, touch targets and safe areas. Fix issues in both themes and report what was tested and any gaps in the PR.
