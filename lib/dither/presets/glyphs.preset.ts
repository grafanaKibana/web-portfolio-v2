import { DitherPreset, type RasterTarget } from "../dither-preset";
import { cellNoise } from "../dither";

/** Font weights drawn into the atlas, light to heavy. */
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/** Binary digits whose font weight follows ink, with a share of digits slowly morphing between 0 and 1. */
export class GlyphsPreset extends DitherPreset {
  /** Draws one binary digit per cell at the weight its ink calls for, morphing a share of digits between 0 and 1. */
  readonly shader = `
uniform sampler2D u_presetTexture;
uniform float u_flip;

// Atlas: the digits 0 and 1 across, font weights 100-900 down.
float digitGlyph(float digit, float weight, vec2 local, float lod) {
  vec2 uv = vec2((digit + clamp(local.x, 0.04, 0.96)) / 2.0, (weight + mix(0.053, 0.947, local.y)) / 9.0);
  return textureLod(u_presetTexture, uv, lod).r;
}

void mark(vec2 pixel, out float on, out vec3 low, out vec3 high) {
  vec2 size = vec2(2.0, 3.6) * u_cell;
  vec2 glyphCell = floor(pixel / size);
  vec2 local = pixel / size - glyphCell;
  float ink = inkAt((glyphCell + 0.5) * size);
  float lod = max(0.0, log2(32.0 / size.x));
  float digit = step(0.5, hash(glyphCell));
  float morph = -1.0;
  if (u_flip > 0.0) {
    float phase = u_time * 0.9 + hash(glyphCell * 0.37) * 9.0;
    float tick = floor(phase);
    bool flipped = hash(glyphCell + tick * 3.1) < u_flip;
    bool before = hash(glyphCell + (tick - 1.0) * 3.1) < u_flip;
    float now = flipped ? 1.0 - digit : digit;
    float previous = before ? 1.0 - digit : digit;
    if (now != previous) {
      float t = clamp((phase - tick) / 0.5, 0.0, 1.0);
      morph = mix(previous, now, t * t * (3.0 - 2.0 * t));
    }
    digit = now;
  }
  float weight = clamp(floor(ink * 8.0 + gradientNoise(glyphCell)), 0.0, 8.0);
  on = digitGlyph(digit, weight, local, lod);
  if (morph >= 0.0) {
    float squeeze = mix(1.0, 0.28, morph);
    float squeezed = 0.5 + (local.x - 0.5) / squeeze;
    float zero = squeezed > 0.04 && squeezed < 0.96 ? digitGlyph(0.0, weight, vec2(squeezed, local.y), lod) : 0.0;
    on = max(zero * (1.0 - smoothstep(0.5, 0.95, morph)), digitGlyph(1.0, weight, local, lod) * smoothstep(0.25, 0.8, morph));
  }
  on *= smoothstep(0.0, 0.5, ink);
  low = rampAt(0.0);
  high = rampAt(1.0);
}`;

  /**
   * Sets how many digits are mid-morph at any moment.
   * @param flip - Share of digits flipping, in the unit interval.
   */
  constructor(private readonly flip = 0.075) {
    super("glyphs", "Glyphs", { cell: 3, contrast: 1.35, strength: 0.5, fade: "smooth", tide: { amount: 0.3, speed: 0.4 } });
  }

  /**
   * Stops flipping under reduced motion.
   * @param moving - Whether ambient motion runs.
   * @returns The flip share.
   */
  override uniforms(moving: boolean) {
    return { u_flip: moving ? this.flip : 0 };
  }

  /**
   * Draws one character per cell at the weight its coverage calls for, fading the faintest out by opacity.
   * @param target - Canvas, coverage sampler, and glyph settings.
   */
  rasterize(target: RasterTarget) {
    const { context, width, height, scale, coverage, glyphs, glyphFamily } = target;
    const cellWidth = this.tone.cell * 2 * scale;
    const cellHeight = this.tone.cell * 3.6 * scale;
    const columns = Math.ceil(width / cellWidth);
    const rows = Math.ceil(height / cellHeight);
    const alpha = coverage(columns, rows);
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const value = alpha[row * columns + column] ?? 0;
        if (value < 0.04) continue;
        const weight = (Math.min(8, Math.floor(value * 8 + cellNoise(column, row))) + 1) * 100;
        const eased = Math.min(1, value / 0.5);
        context.globalAlpha = eased * eased * (3 - 2 * eased);
        context.font = `${String(weight)} ${String(cellHeight * 0.925)}px ${glyphFamily}`;
        context.fillText(glyphs[column % glyphs.length] ?? "0", (column + 0.5) * cellWidth, (row + 0.52) * cellHeight);
      }
    }
    context.globalAlpha = 1;
  }

  /** @returns An atlas of the binary digits at every font weight. */
  override async texture() {
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace";
    await Promise.all(WEIGHTS.map((weight) => document.fonts.load(`${String(weight)} 53px ${family}`).catch(() => [])));
    const atlas = document.createElement("canvas");
    atlas.width = 64;
    atlas.height = 64 * WEIGHTS.length;
    const context = atlas.getContext("2d");
    if (!context) throw new Error("Glyph atlas unavailable");
    context.fillStyle = "#000";
    context.fillRect(0, 0, atlas.width, atlas.height);
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    WEIGHTS.forEach((weight, row) => {
      context.font = `${String(weight)} 53px ${family}`;
      ["0", "1"].forEach((digit, column) => { context.fillText(digit, column * 32 + 16, row * 64 + 33.5); });
    });
    return atlas;
  }
}
