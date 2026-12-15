# Following a move
src/main.js connects menus, match state and the frame loop. src/input/pointerController.js interprets gestures. CanvasRenderer.screenToArena reverses the same camera transform used by worldToScreen. Keep these transforms paired when changing layout.

GameSim.step advances rules at SIM_CONFIG.fixedDt. Use aiControlsPlayer for simulations. Keep presentation out of those trials. src/net separates session handling from transport. Check a guest view before changing coordinate handling.

index.html and styles.css position overlays separately from the canvas. sw.js lists offline assets. Cache identifiers and APP_VERSION serve different purposes.
