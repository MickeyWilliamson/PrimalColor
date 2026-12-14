# Handmade Audio Assets (`assets/audio/`)

Drop web-ready **`.mp3`** files here (44.1 kHz, Mono 128 kbps for SFX, Stereo 160–192 kbps for Music loops), then add the filename into [`manifest.json`](./manifest.json).

- **Reverting:** Set any slot back to `null` in `manifest.json` to instantly switch that sound back to the built-in procedural synth.
- **Variations:** Rapid sounds like `"clash"` accept an array, e.g. `["clash-1.mp3", "clash-2.mp3", "clash-3.mp3"]`.
- **Keep raw `.wav` studio masters** on your local computer or Google Drive so the web repo stays fast.
