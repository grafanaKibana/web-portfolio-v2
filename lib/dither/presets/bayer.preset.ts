import { DitherPreset, type RasterTarget, type ThresholdTile } from "../dither-preset";
import { bayerThreshold } from "../dither";

/** Labels and palette distances of the Bayer weights. */
const weights = {
  bold: { label: "Bayer", depth: 0.2 },
  heavy: { label: "Bayer heavy", depth: 0.34 },
} as const;

/** Ordered 8×8 Bayer dots mixing neighboring palette stops; heavier weights mix stops further apart. */
export class BayerPreset extends DitherPreset {
  /** Marks each Bayer cell whose threshold falls below the cell's coverage. */
  readonly shader = `
void mark(vec2 pixel, out float on, out vec3 low, out vec3 high) {
  ivec2 cell = ivec2(floor(pixel / u_cell));
  float ink = inkAt((vec2(cell) + 0.5) * u_cell);
  on = step(bayer(cell), coverageOf(ink));
  low = rampAt(ink - u_depth);
  high = rampAt(ink + u_depth);
}`;

  /**
   * Picks the palette distance of the dots.
   * @param weight - Bold mixes neighboring stops; heavy mixes stops further apart.
   */
  constructor(weight: keyof typeof weights) {
    super(`bayer-${weight}`, weights[weight].label, { depth: weights[weight].depth });
  }

  /** @returns The 8×8 Bayer matrix at this preset's cell size. */
  override thresholdTile(): ThresholdTile {
    return {
      cells: 8,
      cellSize: this.tone.cell,
      /**
       * Reads the Bayer threshold of one tile cell.
       * @param x - Cell column.
       * @param y - Cell row.
       * @returns The cell's threshold.
       */
      threshold: (x: number, y: number) => bayerThreshold(x, y, 8),
    };
  }

  /**
   * Fills each cell whose Bayer threshold falls below its coverage.
   * @param target - Canvas and coverage sampler.
   */
  rasterize(target: RasterTarget) {
    const { context, width, height, scale, coverage } = target;
    const cell = Math.max(1, Math.round(this.tone.cell * scale));
    const columns = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    const alpha = coverage(columns, rows);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        if ((alpha[row * columns + column] ?? 0) > bayerThreshold(column, row, 8)) context.fillRect(column * cell, row * cell, cell, cell);
      }
    }
  }
}
