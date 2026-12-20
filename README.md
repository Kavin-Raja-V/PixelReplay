# PixelReplay

![PixelReplay running in Brave](preview.png)

## Run locally

From this directory run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8000/). For hosting, publish this directory as a static site over HTTPS. No packages or build step are required.

Paint with Brush, Fill or Eraser. Use Ctrl+Z and Ctrl+Y to move through history. Export writes a 512 × 512 PNG using 32-pixel squares. The editing surface itself is a 16 × 16 DOM grid.

## What does a five-cell drag store?

The grid captures the pointer and delegates movement to `move`, interpolating skipped cells. `paint` uses a Map keyed by the row-major index. For five distinct changed cells, `finish` pushes a single array of five objects shaped like `{i: 18, before: "#ffffff", after: "#fa7658"}`. Revisiting index 18 keeps the first before-color. Releasing outside still ends the captured stroke. A fresh edit empties redoStack. Clear and flood fill are also undoable strokes.

## Where does replay read from?

The play handler uses `undoStack` in forward order, excluding undone edits. It temporarily renders white, then applies each stroke's after-colors to the view. The underlying pixels stay intact. The next scheduled delay reads 260 ms divided by the speed selector. An already scheduled delay completes first. Clear is disabled and guarded during playback. Stop restores the saved view through `sync`, which persists pixels and both stacks between sessions.
