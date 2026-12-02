import { HeroDitherPreset } from "./hero-dither-preset";

/** Line screen whose strokes thicken with ink, drawn at any angle. */
export class LinesPreset extends HeroDitherPreset {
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

  /** @returns The stroke angle in radians. */
  override uniforms() {
    return { u_lineAngle: this.angle * Math.PI / 180 };
  }
}
