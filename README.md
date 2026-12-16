# Primal Color

A fast, full-screen abstract tower-capture strategy game built with pure HTML5 Canvas, procedural Web Audio, zero-cost WebRTC Online Multiplayer, and decoupled ES Modules (zero build step, zero external media requirements, installable as a mobile PWA with offline play).

**Play Live:** https://mickeywilliamson.github.io/PrimalColor/

## Development guide

Start with [project status](docs/PROJECT_STATUS.md) and [contributor instructions](AGENTS.md).

| Question | Reference |
| --- | --- |
| What defines the game? | [Game design and GDD](docs/GAME_DESIGN.md) |
| What comes next? | [Roadmap](docs/ROADMAP.md) · [Implementation plan](docs/DEVELOPMENT_PLAN.md) |
| How does it work? | [Architecture](docs/ARCHITECTURE.md) · [Design decisions](docs/DESIGN_DECISIONS.md) |
| How do I verify changes? | [Testing](docs/TESTING.md) · [Changelog](CHANGELOG.md) |

## Features

- **Three Arena Chapters (`I · II · III`) & 18 Handcrafted Arenas:** Progress from **Chapter I · Initiate** (Fixed starts), to **Chapter II · Tactician** (Tagged starts + **Mortar `⬠`** over-the-wall siege landmark), to **Chapter III · Crucible** (Random well-spaced starts), plus **3 chapter-tuned procedural Random generators**, best-time tracking, 1–3 star ratings, and a one-time **Chapter Briefing** modal (`i`).
- **Cut Paper Visuals, Light & Dark Modes, and 4 Backgrounds:** Crisp printed tower patterns, 6-cell slanted Tape production timers, Twist responsive title orbit, toggleable **Dark / Light** themes, **4 Background Styles** (`Blank`, `Minimal`, `Normal`, `Vibrant`), **Colorblind Marks (`╱`, `••`, `✚`)**, **Haptics**, and independent **SFX / Ambient** sliders.
- **Online Multiplayer (`ONLINE`):** Play live against friends directly on GitHub Pages with **4-letter Room Codes** and `?join=CODE` invite links via zero-cost WebRTC P2P (`PeerJsTransport` behind a swappable `MultiplayerTransport` adapter). Supports **1v1 Duel** (with `180°` Guest camera flip) and **1v1v1** (with CPU fill), all 18 arenas + 3 Random generators grouped by chapter, 20 Hz Host-authoritative sync, and automatic AI takeover on disconnect.
- **Daily Prism Challenge (`DAILY #N`):** Shared deterministic daily match worldwide across all three chapters with win-streak tracking and spoiler-free share cards.
- **Three Core Tower Archetypes + Chapter II Mortar Landmark:**
  - **Forge (Circle):** Balanced troop generator and versatile anchor (Tiers I–III).
  - **Prism (Triangle):** `+18%` launch speed + automatic chromatic laser turret.
  - **Bastion (Square):** Heavy armor shields + high MAX troop capacity.
  - **Mortar (Pentagon · Chapter II+ Landmark):** Lobs arcing shells over barrier walls to chip and rotate across strongest enemy towers in range (never solo-captures).
- **Secondary-Color Chromatic Zones & Prism Overdrive:** Combat clashes and captures spawn **Orange (Solar Surge)**, **Green (Verdant Ward)**, and **Purple (Void Vortex)** tactical zones; captures and upgrades charge a `6.5s` **Prism Overdrive**.
- **Cut Paper Arena Builder (Dev Tools):** Unlockable via 5 taps on the Settings title or `?dev=1` (`Dev: Arena Builder` + `Dev: Unlock All Chapters`) with core towers + Mortar, walls, symmetry mirroring, Fixed/Tagged/Random spawns, `215u`/`88u` orbit-safe validation, local saves, JSON export, and 1-tap Playtest.
- **Mobile-First Controls, Bootcamp & Feedback:** Generous touch hitboxes, chain-drag, rigid `90°` screen rotation, interactive 6-step Mouse/Touch **Bootcamp**, visual `?` **Field Guide**, atomic-cache offline PWA (`sw.js`), and in-game **Send Feedback** routed through Cloudflare Workers to GitHub Issues.

## Architecture

Simulation logic in `src/sim/` runs at a pure 60 Hz fixed timestep with zero Canvas or DOM dependencies. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full module ownership (`src/sim/`, `src/render/`, `src/input/`, `src/ui/`, `src/net/`, `src/audio/`, `worker/index.js`, `sw.js`, and `tests/`).

## Run Locally & Test

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` (or `http://localhost:8000/?mp=local` across two tabs for local multiplayer, `?dev=1` for Dev Tools). Run fast automated checks with:

```bash
npm run test:spawns && npm run test:builder && npm run test:mortar && npm run test:resilience
```
