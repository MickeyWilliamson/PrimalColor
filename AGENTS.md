# Primal Color

Start with [project status](docs/PROJECT_STATUS.md) and recent commits on `main`. For feature work, consult [game design](docs/GAME_DESIGN.md), [roadmap](docs/ROADMAP.md), and the [implementation plan](docs/DEVELOPMENT_PLAN.md). Treat milestones as context, not authorization to implement later waves. Scope each PR to the requested outcome and update handoff docs when milestones merge.

Treat local `docs/` as the fast day-to-day source of truth. Fetch [the GDD](https://docs.google.com/document/d/1osJQZwY6F-NxR0t57nQHkHnE5AT4oIfMzhg5Fmk49Hw/edit) only when changing game rules, updating the roadmap, or explicitly syncing the GDD. `Current Build` describes shipped mechanics; roadmaps are proposals. If code differs, flag it and verify before changing rules.

Keep the deployed game static, offline-capable, and playable without `npm`. Use ES modules and procedural assets. Keep rules in `src/sim`, drawing in `src/render`, gestures in `src/input`, and networking behind `src/net/transport.js`. Preserve multiplayer determinism, bump `CACHE_NAME`, and update `sw.js` for new production modules. Never use the word "Memphis" in player-facing UI copy.

Work on a branch. Link the issue, explain visible changes, run relevant checks in [docs/TESTING.md](docs/TESTING.md), and distinguish emulation from physical playtests. Keep personal playtester details out of GitHub. Update `CHANGELOG.md` and `docs/` when behavior changes.

## Workflow & low-usage discipline
- **Optimize requests automatically:** Interpret casual or artist-first requests using full repo context and tighten them into the smallest clean PR scope. If a request spans multiple PRs, has ambiguity that risks rework, or requires expensive QA, surface a 1–2 line scope check before running heavy tools.
- **Minimize token burn:** Use targeted `rg` searches and small line ranges instead of reading whole files. Batch independent reads in parallel. Run fast Node suites (`npm run test:spawns`, `test:builder`, `test:mortar`, `test:resilience`) before full Playwright. Avoid multi-agent swarms unless explicitly requested. Keep replies crisp.

## Visual changes
For every change affecting UI, canvas rendering, overlays, menus, prompts, animations, or other visible content, verify both light and dark mode before merging. Check phone portrait, landscape, and desktop. Confirm all text, labels, icons, controls, and interaction states remain legible against their actual backgrounds, including effects and translucent layers. Aim for at least 4.5:1 contrast for normal text and 3:1 for large text. Check wrapping, clipping, touch targets, and safe areas. Fix issues in both themes and report what was tested and any gaps in the PR.
