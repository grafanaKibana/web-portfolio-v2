/** Normalized sRGB color. */
export type Rgb = readonly [number, number, number];

/**
 * Converts a six-digit hex color to normalized sRGB components.
 * @param hex - Color written as `#rrggbb`.
 * @returns Red, green, and blue in the unit interval.
 */
export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/**
 * Relative luminance weights applied to gamma-encoded components, matching the dither shader.
 * @param color - Normalized sRGB color.
 * @returns Perceptual brightness in the unit interval.
 */
export function lumaOf(color: Rgb) {
  return 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
}

/**
 * Orders a hero palette from the page-colored end to the ink end and applies the readability veil.
 * @param palette - Theme palette in any stop order.
 * @param veilColor - Veil surface color.
 * @param veil - Veil opacity applied to every stop.
 * @param theme - Light ramps run from light to dark; dark ramps run from dark to light.
 * @returns Six veiled colors where index 0 is the paper end.
 */
export function resolveDitherRamp(palette: readonly string[], veilColor: Rgb, veil: number, theme: "light" | "dark"): Rgb[] {
  return palette
    .map((hex) => hexToRgb(hex).map((channel, index) => channel + ((veilColor[index] ?? 0) - channel) * veil) as unknown as Rgb)
    .sort((a, b) => (theme === "light" ? lumaOf(b) - lumaOf(a) : lumaOf(a) - lumaOf(b)));
}

/**
 * Finds the field's usable tone span, ignoring the extreme two percent at each end.
 * @param lumas - Sampled field brightness values.
 * @param theme - Light fields map bright tones to no ink; dark fields map dark tones to no ink.
 * @returns Brightness mapped to zero ink, then brightness mapped to full ink.
 */
export function resolveLumaRange(lumas: readonly number[], theme: "light" | "dark"): readonly [number, number] {
  const sorted = [...lumas].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const high = sorted[Math.floor(sorted.length * 0.98)] ?? 1;
  return theme === "light" ? [high, low] : [low, high];
}

/** Flipped bell hanging from a top edge with a Cauchy profile, whose shoulders taper slowly and smoothly. */
export type HeaderBell = {
  /** Horizontal center in CSS pixels. */
  centerX: number;
  /** Top edge the bell hangs from, in CSS pixels. */
  top: number;
  /** Half width where the bell has fallen to half its depth, in CSS pixels. */
  halfWidth: number;
  /** Depth below the top edge at the center, in CSS pixels. */
  depth: number;
};

/**
 * Measures how far a point lies through a flipped bell, relative to the bell's boundary straight above or below it.
 * @param x - Horizontal position in CSS pixels.
 * @param y - Vertical position in CSS pixels.
 * @param bell - Bell geometry.
 * @returns 0 at the top edge, 1 on the boundary, and larger outside.
 */
export function bellReach(x: number, y: number, bell: HeaderBell) {
  const across = (x - bell.centerX) / bell.halfWidth;
  return (y - bell.top) * (1 + across * across) / bell.depth;
}

/**
 * Paints a soft alpha mask that is opaque over the bell's middle and fades out across its boundary and toward its sides.
 * @param width - Image width in pixels.
 * @param height - Image height in pixels.
 * @param scale - Image pixels per CSS pixel.
 * @param bell - Bell geometry in CSS pixels.
 * @returns RGBA bytes, row by row, where only alpha carries the mask.
 */
export function paintBellAlpha(width: number, height: number, scale: number, bell: HeaderBell) {
  const data = new Uint8ClampedArray(width * height * 4);
  /**
   * Eases a share in the unit interval.
   * @param value - Unclamped share.
   * @returns Smoothstep of the clamped share.
   */
  const ease = (value: number) => {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cssX = (x + 0.5) / scale;
      // The blur serves reading over the content column; toward the free sides it fades out even at the top edge.
      const side = ease((Math.abs(cssX - bell.centerX) / bell.halfWidth - 0.5) / 0.8);
      const edge = ease(bellReach(cssX, (y + 0.5) / scale, bell) - 0.1);
      data[(y * width + x) * 4 + 3] = Math.round(255 * (1 - edge) * (1 - side));
    }
  }
  return data;
}

