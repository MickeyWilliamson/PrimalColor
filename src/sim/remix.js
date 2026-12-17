import { BUILDER_LIMITS, clamp, snapCoord } from './customMaps.js';

// Only the copy created by Remix changes. Saved and imported designs keep
// their authored geometry, as do official games and multiplayer replays.
export function alignRemixToGrid(source) {
  const { arenaWidth: width, arenaHeight: height, gridStep: step,
    minX, maxX, minY, maxY, wallMargin } = BUILDER_LIMITS;

  // Round half steps away from centre so reflected coordinates stay
  // reflected (e.g. 610/990 -> 600/1000). Clamp to whole grid cells.
  function axis(value, size, lo, hi) {
    const grid = value < size/2 ? size - snapCoord(size - value) : snapCoord(value);
    return clamp(grid, Math.ceil(lo/step)*step, Math.floor(hi/step)*step);
  }
  const wallX = x => axis(x, width, wallMargin, width - wallMargin);
  const wallY = y => axis(y, height, wallMargin, height - wallMargin);
  return {
    ...source,
    towers: source.towers.map(t => ({
      ...t, x: axis(t.x, width, minX, maxX), y: axis(t.y, height, minY, maxY),
    })),
    obstacles: source.obstacles.map(w => ({
      ...w, ax: wallX(w.ax), ay: wallY(w.ay), bx: wallX(w.bx), by: wallY(w.by),
    })),
  };
}
