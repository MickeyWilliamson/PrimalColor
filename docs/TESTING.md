# Playtest & verification checklist

Record version, device, orientation, mode, map or seed, expected result, actual result, and repetitions. Use the in-game feedback button. Ask permission before sharing a recording and omit personal names.

- **iPhone 16 Pro (Safari & Home Screen):** Double-tap empty space and a tower, drag, and open a menu. Rotate mid-tutorial and confirm every tower remains visible.
- **Pixel 10 Pro (Chrome & installed PWA):** Check all six Bootcamp lessons, chain attacks, cancellation, and offline reload after one online visit.
- **Windows PC (mouse):** Resize mid-match, check drag targeting, check Mortar shells/long matches for GPU stability, and host a duel with each phone (swap host and guest).

For friends and family, let a new player try without coaching. Note the first confusing action, time to first capture, and whether they could explain a loss. Swap sides on the same map and record both results.

## Touch issue #24
Currently unreproduced. Use the ordinary game or a PR preview. If it recurs, note the actions, device, orientation, and whether the menu still works in GitHub. No recordings required.

## Automated checks

Use Node 22 and Python 3. Run the fast deterministic Node suites first (seconds, zero browser overhead):

```bash
npm run test:spawns      # Chapter metadata, 18 arenas, Fixed/Tagged/Random determinism
npm run test:builder     # Arena Builder validation, 215u/88u clearance, save/JSON round-trip
npm run test:mortar      # Mortar targeting rotation, over-wall shelling, MP snap.mt sync
npm run test:resilience  # RAF/ctx unwinding, GPU cap, audio voice cap, atomic SW checks
```

For UI, canvas, or layout changes, run Playwright (`npm install`, `npx playwright install chromium webkit`, then `npm test`). Playwright uses a local Python server and simulated touch/desktop engines — always distinguish emulation from physical-device Safari/Chrome tests. On Windows, substitute `python` for `python3` if needed.

For balance or AI changes, run `npm run balance -- 30` (30 seeded Normal AI duels per map on the first three maps). Wins follow spawn slot order; mean seconds excludes draws and 240s timeouts. Reuse seeds across revisions and swap sides before tuning.

## Arena Builder workspace

Open Settings, tap the heading five times, then choose Arena Builder. Confirm the back button returns to the title and the real install prompt is the only source of an install button. In landscape, check the single command row, board edges, and controls with phone safe areas. Remix Citadel Crossfire, select Move, stretch one wall end and rotate. The guide should stay straight. Tap the status for full checks, then try Undo, Redo, Test and Back to Builder. Check that a tap dismissing a rule menu leaves the draft unchanged. Compare both themes and confirm portrait still puts the rules below the board.
