import { HeroDitherPreset } from "./hero-dither-preset";

/** Labels and palette distances of the Bayer weights. */
const weights = {
  bold: { label: "Bayer", depth: 0.2 },
  heavy: { label: "Bayer heavy", depth: 0.34 },
} as const;

/** Ordered 8×8 Bayer dots mixing neighboring palette stops; heavier weights mix stops further apart. */
export class BayerPreset extends HeroDitherPreset {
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
}
