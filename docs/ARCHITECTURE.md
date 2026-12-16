# Following a move
src/main.js connects menus, match state and the frame loop. src/input/pointerController.js interprets gestures. CanvasRenderer.screenToArena reverses the same camera transform used by worldToScreen. Keep these transforms paired when changing layout.

GameSim.step advances rules at SIM_CONFIG.fixedDt. Use aiControlsPlayer for simulations. Keep presentation out of those trials. src/net separates session handling from transport. Check a guest view before changing coordinate handling.

src/render/titleOrbit.js draws the menu independently of the match. src/render/towerArt.js supplies the tower faces and production timer to CanvasRenderer and the guide. src/render/paperUI.js sets up the guide illustrations and scrollbars.

index.html, styles.css and paper.css position overlays separately from the canvas. sw.js lists offline assets. Cache identifiers and APP_VERSION serve different purposes.
