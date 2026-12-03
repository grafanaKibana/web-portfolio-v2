import type { DitherPreset, ThresholdTile } from "@/lib/dither/dither-preset";
import { heroFadeStops } from "../hero-background.config";
import { type Rgb, lumaOf, resolveDitherRamp, resolveLumaRange } from "./hero-dither.helpers";

/** Mip level of the compact field whose size the baked maps take; the overlay samples the field about this coarsely on common screens. */
const POSTER_LEVEL = 2;

/** How far the overlay's sampling sits toward the next coarser level. */
const POSTER_LEVEL_BLEND = 0.8;

/** Share of the layer the hero covers in common layouts, where the pattern finishes dissolving. */
const POSTER_PATTERN_END = 0.875;

/** Device pixel ratios the tile is sized for exactly; ratios between them use the nearest. */
const POSTER_DENSITIES = [1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4] as const;

/** Color theme a poster belongs to. */
type ColorTheme = "light" | "dark";

/** Opaque RGB bytes of a field image, row by row. */
export type FieldPixels = { pixels: ArrayLike<number>; width: number; height: number };

/** Floating-point RGB image used while smoothing a field. */
type Plane = { values: Float64Array; width: number; height: number };

/** Baked inputs of one theme's static dither: its tone span and the maps CSS composites into marks. */
export type DitherPosterMaps = {
  width: number;
  height: number;
  /** Brightness mapped to zero ink, then brightness mapped to full ink. */
  luma: readonly [number, number];
  /** One byte per pixel: how much ink the field asks for. */
  ink: Uint8Array;
  /** RGB bytes of the color marked cells take. */
  high: Uint8Array;
  /** RGB bytes of the color unmarked cells take. */
  low: Uint8Array;
};

/** Generated bake of the active preset: its tone spans, and the static frame's images when the preset has a threshold tile. */
export type DitherPosterBake = {
  preset: string | null;
  luma: Record<ColorTheme, [number, number]> | null;
  poster: ({ tile: string; cells: number; cellSize: number } & Record<ColorTheme, { ink: string; high: string; low: string }>) | null;
};

/** Images and settings the static dither's style rule is written from. */
export type DitherPosterStyle = {
  /** Data URL of the threshold tile. */
  tile: string;
  /** Cells along each side of the tile. */
  cells: number;
  /** Cell size in CSS pixels, before rounding to device pixels. */
  cellSize: number;
  /** Per-theme image URLs: the smoothed field and the baked maps. */
  themes: Record<ColorTheme, { field: string; ink: string; high: string; low: string }>;
};

/**
 * Limits a value to the unit interval.
 * @param value - Any number.
 * @returns The nearest value between 0 and 1.
 */
function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Share of a cell to mark for an ink amount, mirroring the dither shader's `coverageOf`.
 * @param ink - Ink amount in the unit interval.
 * @returns Coverage in the unit interval, rising with ink.
 */
export function coverageOf(ink: number) {
  const edge = clamp(ink / 0.1);
  return (0.5 + (ink - 0.5) * 0.7) * edge * edge * (3 - 2 * edge);
}

/**
 * Opacity of the hero's vertical page-color fade, mirroring the shaders' `fadeOpacity`.
 * @param position - Vertical position in the unit interval.
 * @returns Fade opacity at that position.
 */
export function fadeAt(position: number) {
  for (let index = 1; index < heroFadeStops.length; index += 1) {
    const [start, startAlpha] = heroFadeStops[index - 1] ?? [0, 0];
    const [end, endAlpha] = heroFadeStops[index] ?? [1, 1];
    if (position <= end) return startAlpha + (endAlpha - startAlpha) * clamp((position - start) / (end - start));
  }
  return 1;
}

/**
 * Looks a tone up on a six-stop ramp, mirroring the dither shader's `rampAt`.
 * @param ramp - Colors from the paper end to the ink end.
 * @param tone - Position along the ramp; values outside the unit interval clamp.
 * @returns The interpolated color.
 */
function rampAt(ramp: readonly Rgb[], tone: number): Rgb {
  const position = clamp(tone) * (ramp.length - 1);
  const index = Math.min(Math.floor(position), ramp.length - 2);
  const from = ramp[index] ?? [0, 0, 0];
  const to = ramp[index + 1] ?? from;
  return [0, 1, 2].map((channel) => (from[channel] ?? 0) + ((to[channel] ?? 0) - (from[channel] ?? 0)) * (position - index)) as unknown as Rgb;
}

/**
 * Averages each two-by-two block into one pixel, as one mip level does.
 * @param plane - Image to reduce.
 * @returns The image at half the width and height.
 */
function halve(plane: Plane): Plane {
  const width = plane.width >> 1;
  const height = plane.height >> 1;
  const values = new Float64Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        const top = (2 * y * plane.width + 2 * x) * 3 + channel;
        const bottom = top + plane.width * 3;
        values[(y * width + x) * 3 + channel] = ((plane.values[top] ?? 0) + (plane.values[top + 3] ?? 0) + (plane.values[bottom] ?? 0) + (plane.values[bottom + 3] ?? 0)) / 4;
      }
    }
  }
  return { values, width, height };
}

/**
 * Samples an image between its pixel centers.
 * @param plane - Image to sample.
 * @param u - Horizontal position in the unit interval.
 * @param v - Vertical position in the unit interval.
 * @param channel - Color channel index.
 * @returns The bilinearly interpolated value.
 */
function sample(plane: Plane, u: number, v: number, channel: number) {
  const x = clamp(u) * plane.width - 0.5;
  const y = clamp(v) * plane.height - 0.5;
  const left = Math.max(0, Math.floor(x));
  const top = Math.max(0, Math.floor(y));
  const right = Math.min(plane.width - 1, left + 1);
  const bottom = Math.min(plane.height - 1, top + 1);
  const across = clamp(x - left);
  const down = clamp(y - top);
  /**
   * Reads one stored value.
   * @param column - Pixel column.
   * @param row - Pixel row.
   * @returns The channel value there.
   */
  const at = (column: number, row: number) => plane.values[(row * plane.width + column) * 3 + channel] ?? 0;
  return (at(left, top) * (1 - across) + at(right, top) * across) * (1 - down) + (at(left, bottom) * (1 - across) + at(right, bottom) * across) * down;
}

/**
 * Bakes one theme's static dither inputs from the compact field with the same tone settings the overlay shader applies live.
 * @param field - Compact smoothed field.
 * @param theme - Color theme of the field.
 * @param preset - Preset whose tone to bake.
 * @param palette - Theme palette in any stop order.
 * @param veil - Readability veil color and opacity.
 * @returns The field's tone span and its ink and color maps.
 */
export function bakeDitherPoster(field: FieldPixels, theme: ColorTheme, preset: DitherPreset, palette: readonly string[], veil: { color: Rgb; opacity: number }): DitherPosterMaps {
  let fine: Plane = { values: Float64Array.from({ length: field.width * field.height * 3 }, (_, index) => {
    const value = (field.pixels[index] ?? 0) / 255;
    return value + ((veil.color[index % 3] ?? 0) - value) * veil.opacity;
  }), width: field.width, height: field.height };
  for (let level = 0; level < POSTER_LEVEL; level += 1) fine = halve(fine);
  const coarse = halve(fine);
  const { width, height } = fine;
  const lumas = Array.from({ length: width * height }, (_, index) => {
    const u = (index % width + 0.5) / width;
    const v = (Math.floor(index / width) + 0.5) / height;
    return lumaOf([0, 1, 2].map((channel) => (fine.values[index * 3 + channel] ?? 0) * (1 - POSTER_LEVEL_BLEND) + sample(coarse, u, v, channel) * POSTER_LEVEL_BLEND) as unknown as Rgb);
  });
  const luma = resolveLumaRange(lumas, theme);
  const ramp = resolveDitherRamp(palette, veil.color, veil.opacity, theme);
  const { depth, contrast, bias } = preset.tone;
  const ink = new Uint8Array(width * height);
  const high = new Uint8Array(width * height * 3);
  const low = new Uint8Array(width * height * 3);
  lumas.forEach((value, index) => {
    const amount = clamp((clamp((value - luma[0]) / (luma[1] - luma[0])) - 0.5) * contrast + 0.5 + bias);
    // Full ink stays one step short of white, so cells whose threshold no coverage reaches never mark.
    ink[index] = Math.min(254, Math.round(amount * 255));
    // The pattern thins toward the hero's end; the color maps carry that for the common layout, where image rows follow layer rows.
    const thinned = amount * (1 - fadeAt(Math.min(1, (Math.floor(index / width) + 0.5) / height / POSTER_PATTERN_END)));
    rampAt(ramp, thinned + depth).forEach((channel, offset) => { high[index * 3 + offset] = Math.round(channel * 255); });
    rampAt(ramp, thinned - depth).forEach((channel, offset) => { low[index * 3 + offset] = Math.round(channel * 255); });
  });
  return { width, height, luma, ink, high, low };
}

/**
 * Bakes a threshold tile whose bytes, added to an ink byte, reach white exactly where the shader would mark the cell.
 * @param tile - Preset threshold tile.
 * @returns One byte per cell, row by row.
 */
export function bakeThresholdTile(tile: ThresholdTile) {
  return Uint8Array.from({ length: tile.cells * tile.cells }, (_, index) => {
    const threshold = tile.threshold(index % tile.cells, Math.floor(index / tile.cells));
    if (coverageOf(1) <= threshold) return 0;
    // Coverage rises with ink, so the ink at which it crosses the threshold is found by bisection.
    let none = 0;
    let marked = 1;
    for (let step = 0; step < 40; step += 1) {
      const middle = (none + marked) / 2;
      if (coverageOf(middle) > threshold) marked = middle;
      else none = middle;
    }
    return Math.max(0, 254 - Math.floor(255 * none));
  });
}

/**
 * Writes the rule that feeds a static dither's images, fades, and tile size to its layers.
 * @param selector - Selector of the poster element.
 * @param poster - Images and tile settings.
 * @returns CSS text with per-theme custom properties and per-density tile sizes.
 */
export function ditherPosterRule(selector: string, poster: DitherPosterStyle) {
  /**
   * Lists one theme's image properties.
   * @param theme - Color theme.
   * @returns CSS declarations.
   */
  const images = (theme: ColorTheme) => (["field", "ink", "high", "low"] as const).map((name) => `--poster-${name}:url("${poster.themes[theme][name]}")`).join(";");
  /**
   * Converts a unit-interval share to a short percentage.
   * @param share - Value between 0 and 1.
   * @returns CSS percentage text.
   */
  const percent = (share: number) => `${String(Math.round(share * 10000) / 100)}%`;
  const settle = heroFadeStops.map(([position, alpha]) => `color-mix(in srgb,var(--background) ${percent(alpha)},transparent) ${percent(position)}`).join(",");
  const keep = heroFadeStops.map(([position, alpha]) => `rgb(0 0 0/${percent(1 - alpha)}) calc(var(--poster-pattern-end)*${String(position)})`).join(",");
  const thin = heroFadeStops.map(([position, alpha]) => `rgb(${Array.from({ length: 3 }, () => String(Math.round(255 * (1 - alpha)))).join(" ")}) calc(var(--poster-pattern-end)*${String(position)})`).join(",");
  /**
   * Sizes the tile so each cell covers the whole number of device pixels the overlay draws at a density.
   * @param density - Device pixel ratio.
   * @returns Tile side in CSS pixels.
   */
  const tileSize = (density: number) => `${String(Math.round(poster.cells * Math.max(1, Math.round(poster.cellSize * density)) / density * 1000) / 1000)}px`;
  const densities = POSTER_DENSITIES.map((density, index) => {
    const next = POSTER_DENSITIES[index + 1];
    const previous = POSTER_DENSITIES[index - 1];
    const range = [
      previous ? `(min-resolution:${String((previous + density) / 2)}dppx)` : "",
      next ? `(max-resolution:${String((next + density) / 2 - 0.001)}dppx)` : "",
    ].filter(Boolean).join(" and ");
    return `@media ${range}{${selector}{--poster-tile-size:${tileSize(density)}}}`;
  }).join("");
  return `${selector}{--poster-tile:url("${poster.tile}");--poster-settle:linear-gradient(${settle});--poster-keep:linear-gradient(${keep});--poster-thin:linear-gradient(${thin});${images("light")}}`
    + `.dark ${selector}{${images("dark")}}${densities}`;
}
