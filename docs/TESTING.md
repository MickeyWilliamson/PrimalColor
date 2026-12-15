# Playtest checklist
Record version, device, orientation, mode, map or seed, expected result, actual result and repetitions. Use the in-game feedback button. Ask permission before sharing a recording. Omit names.

- iPhone 16 Pro in Safari and from Home Screen. Double tap empty space and a tower, then drag and open a menu. Rotate mid-tutorial and check every tower remains visible.
- Pixel 10 Pro in Chrome and installed mode. Check all six lessons, chain attacks, cancellation and offline reload after one online visit.
- Windows PC with mouse. Resize mid-match, check drag targeting and host a duel with each phone. Swap host and guest.

For friends and family, let a new player try without coaching. Note the first confusing action, time to first capture and whether they could explain a loss. Swap sides on the same map and record both results.

## Touch diagnostics for #24
On the test build open /?touchdebug=1 under the game path. Capture the bottom readout before and after the shift. Check whether down/up keep counting and whether viewport or canvas Y changed. Counters are local, reset on reload, and never upload. Test the normal installed launch separately as it may omit the query.

## Automated checks
Use Node 22 and Python 3. Run npm install, npx playwright install chromium webkit, then npm test. The test uses a local Python server, simulated touch and browser engines, not device Safari. On Windows substitute python for python3 in the server command if needed.

Run npm run balance -- 30 for 30 seeded Normal AI duels per map on the first three maps. Wins follow spawn slot order. Mean seconds excludes draws and matches still running at 240 simulated seconds. Reuse seeds across revisions. Do not infer fairness from a smoke run.
