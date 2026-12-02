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
