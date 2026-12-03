import { DitherPreset, type RasterTarget } from "../dither-preset";

/** Line screen whose strokes thicken with ink, drawn at any angle. */
export class LinesPreset extends DitherPreset {
  /** Thickens strokes across the chosen angle as coverage grows. */
  readonly shader = `
uniform float u_lineAngle;

void mark(vec2 pixel, out float on, out vec3 low, out vec3 high) {
  float pitch = u_cell * 3.0;
  vec2 across = vec2(sin(u_lineAngle), -cos(u_lineAngle));
  float threshold = abs(fract(dot(pixel, across) / pitch) - 0.5) * 2.0;
  float width = 0.75 / pitch;
  float ink = inkAt(pixel);
  float coverage = coverageOf(ink);
  on = smoothstep(-width, width, coverage - threshold) * step(0.004, coverage);
  low = rampAt(ink - u_depth);
  high = rampAt(ink + u_depth);
}`;

  /**
   * Sets the stroke direction.
   * @param angle - Stroke angle in degrees; 90 draws vertical lines, 0 horizontal ones.
   * @param label - Name shown in the preview control.
   */
  constructor(private readonly angle = 90, label = "Lines") {
    super(angle === 90 ? "lines" : `lines-${String(angle)}`, label, { depth: 0.22, fade: "smooth" });
  }

  /**
   * Fills each pixel whose distance across the strokes falls below its coverage.
   * @param target - Canvas and coverage sampler.
   */
  rasterize(target: RasterTarget) {
    const { context, width, height, scale, coverage } = target;
    const pitch = this.tone.cell * 3 * scale;
    const radians = this.angle * Math.PI / 180;
    const alpha = coverage(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const across = ((x + 0.5) * Math.sin(radians) - (y + 0.5) * Math.cos(radians)) / pitch;
        if ((alpha[y * width + x] ?? 0) > Math.abs(across - Math.floor(across) - 0.5) * 2) context.fillRect(x, y, 1, 1);
      }
    }
  }

  /** @returns The stroke angle in radians. */
  override uniforms() {
    return { u_lineAngle: this.angle * Math.PI / 180 };
  }
}
