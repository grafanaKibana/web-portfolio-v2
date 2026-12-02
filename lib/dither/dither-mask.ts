import type { ThresholdTile } from "./dither-preset";

/**
 * Encodes a tile showing the cells whose threshold falls below one tone level.
 * @param tile - Threshold map.
 * @param level - Tone level in the unit interval.
 * @returns A CSS url() value.
 */
function levelTile(tile: ThresholdTile, level: number) {
  let cells = "";
  for (let y = 0; y < tile.cells; y += 1) for (let x = 0; x < tile.cells; x += 1) if (tile.threshold(x, y) < level) cells += `M${String(x)} ${String(y)}h1v1h-1z`;
  const side = String(tile.cells);
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><path d="${cells}"/></svg>`)}")`;
}

/**
 * Builds a CSS rule masking elements into ordered marks over a diagonal tone, full at the top left and `low` at the bottom right.
 * @param selector - Elements to mask.
 * @param tile - Threshold map the marks follow.
 * @param low - Tone at the bottom-right corner.
 * @param levels - Tone steps; more steps make a smoother ramp.
 * @returns A CSS rule, static so it applies from the first paint.
 */
export function orderedMaskRule(selector: string, tile: ThresholdTile, low = 0.4, levels = 16) {
  const layers: { image: string; size: string; repeat: string; composite: string }[] = [];
  // Read bottom-up, the layers evaluate tone₁ ∩ (tile₁ ∪ (tone₂ ∩ (tile₂ ∪ … toneₙ))), so each cell shows exactly where the tone exceeds its threshold.
  for (let step = 1; step <= levels; step += 1) {
    const level = step / levels;
    // The diagonal tone 1 − (1 − low)·t reaches this level at t = (1 − level) / (1 − low).
    const reach = Math.min(1, Math.max(0, (1 - level) / (1 - low))) * 100;
    layers.push({ image: `linear-gradient(to bottom right, #000 ${reach.toFixed(2)}%, transparent ${reach.toFixed(2)}%)`, size: "100% 100%", repeat: "no-repeat", composite: "intersect" });
    if (step < levels) layers.push({ image: levelTile(tile, level), size: `${String(tile.cells * tile.cellSize)}px`, repeat: "repeat", composite: "add" });
  }
  /**
   * Joins one property across all layers.
   * @param key - Layer property.
   * @returns A comma-separated CSS value.
   */
  const join = (key: keyof (typeof layers)[number]) => layers.map((layer) => layer[key]).join(", ");
  return `${selector}{mask-image:${join("image")};mask-size:${join("size")};mask-repeat:${join("repeat")};mask-composite:${join("composite")};mask-position:0 0}`;
}
