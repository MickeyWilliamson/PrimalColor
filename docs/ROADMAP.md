# Gameplay roadmap

Based on gameplay_depth_plan.md v2 and the [GDD](GAME_DESIGN.md). Wave numbers describe order. GitHub assigns PR numbers when changes are opened. See [current status](PROJECT_STATUS.md) for what has shipped.

## Wave 1 · Chapters and Master

[Wave 1A](DEVELOPMENT_PLAN.md#wave-1a-mobile-menu-review) selects the responsive title orbit and quieter static backgrounds. For chapter selection, plan the compact I / II / III selector above the arena carousel. Plan for at least 18 handcrafted arenas overall, subject to confirming how the six current arenas count, and one tuned random generator per chapter.

| Chapter | Start rule | Progression | Map character |
| --- | --- | --- | --- |
| I · Initiate | fixed | Available immediately | Predictable, balanced starts |
| II · Tactician | pool | Stars or wins, threshold open | Shuffle tagged starts among seats, asymmetric layouts and varied walls |
| III · Crucible | random | Stars or wins, threshold open | Choose valid well-spaced starts, open and maze extremes |

Add a developer unlock for testing chapters and available landmarks. Master coordinates attacks, chains supply lines, pressures the leader in three-way play and raids depleted towers without extra resources.

## Wave 2 · Landmarks and Overgrowth

- II introduces the hexagonal Relay Hub. Forward incoming troops immediately along its rally line with a proposed 40% speed boost.
- III adds the diamond Overdrive Catalyst. Low production trades off against passive charge. The suggested 6% per second needs simulation before adoption.
- Retain unlocked landmarks in later chapters and the builder. Overgrowth periodically creates larger, overlapping orange, green and purple zones. Decide stacking rules before tuning.

## Wave 3 · Arena Builder

Support touch and mouse placement, unlocked towers and landmarks, starting tier and garrison, oversized Bastions, walls, timed or permanent zones and all three spawn rules. Validate spacing, orbital clearance, walls and seat counts before play or share. Provide instant playtest and a reproducible `?custom=...` link. A developer-only Submit Arena action can extend the existing Cloudflare feedback route to GitHub Issues. Community rotation is future work.

## Wave 4 · Prism Gauntlet

Five increasingly difficult seeded stages. Choose one of three tactical boons between victories. Keep tournaments separate from the first solo run.

## Parked ideas

Fog Garrisons could hide enemy counts until adjacency. Decide separately whether it belongs to Master or a mutator. Revisit Unfair only after Master playtests, using disclosed starting advantages rather than faster production. Vault, Blitz, Sudden Death, asymmetric siege, community maps and ranked tournaments have no assigned delivery wave.
