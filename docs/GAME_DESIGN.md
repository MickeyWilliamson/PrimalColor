# Game design guide

[Primal Color Game Design Document](https://docs.google.com/document/d/1osJQZwY6F-NxR0t57nQHkHnE5AT4oIfMzhg5Fmk49Hw/edit) is the overarching design reference (`Current Build` for shipped mechanics; `Gameplay Depth & Builder Plan` for proposals; older Unity/brainstorming tabs are historical). Use local `docs/` for routine work and sync the GDD at milestones. Flag conflicts before changing rules.

## Design principles

- Keep the first match understandable with a gesture and one contextual cue. Preserve the compact menu and leave room for interactive title art.
- Preserve three player tower silhouettes: Forge (Circle), Prism (Triangle), and Bastion (Square), each with Tiers I–III and no branching evolutions. Introduce chapter landmarks as distinct neutral objectives (**Mortar `⬠`** shipped in Chapter II; **Diamond Catalyst `◆`** planned for Chapter III).
- Reward decisions through routing, timing, and map control. All AI difficulties (including planned `Master`) play under the exact same economy.
- Preserve touch and mouse play, Light and Dark themes, Cut Paper readability, and colorblind marks. Keep competitive geometry identical for all seats (Bootcamp may adapt its teaching layout). Never use the word "Memphis" in player-facing UI copy.
- Keep static, offline-capable solo play and procedural visuals and sound. Online play or submission endpoints must never block local matches.

See [Roadmap](ROADMAP.md) for planned content and [Architecture](ARCHITECTURE.md) for code ownership.
