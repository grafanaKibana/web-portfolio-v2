import assert from "node:assert/strict";
import test from "node:test";
import { BayerPreset } from "@/lib/dither/presets/bayer.preset";
import { bakeDitherPoster, bakeThresholdTile, coverageOf, ditherPosterRule, fadeAt } from "./hero-dither.poster";

const palette = ["#F8F6EC", "#8BB58B", "#295D48", "#E3E9D6", "#BDD5B3", "#568F68"];

/**
 * Builds a horizontal brightness sweep large enough to survive the bake's smoothing.
 * @returns Opaque RGB bytes running from black to white.
 */
function sweep() {
  const width = 64;
  const height = 32;
  return { pixels: Uint8Array.from({ length: width * height * 3 }, (_, index) => Math.round((Math.floor(index / 3) % width) / (width - 1) * 255)), width, height };
}

test("coverage rises with ink and the fade runs from clear to opaque", () => {
  for (let step = 1; step <= 100; step += 1) assert.ok(coverageOf(step / 100) >= coverageOf((step - 1) / 100));
  assert.equal(coverageOf(0), 0);
  assert.equal(fadeAt(0), 0);
  assert.equal(fadeAt(1), 1);
});

test("an ink byte plus its tile byte reaches white only in cells the coverage marks", () => {
  const thresholds = [0.05, 0.3, 0.6, 0.84, 0.95];
  const tile = bakeThresholdTile({
    cells: thresholds.length,
    cellSize: 1,
    /**
     * Gives each column one of the sampled thresholds.
     * @param x - Cell column.
     * @returns The column's threshold.
     */
    threshold: (x) => thresholds[x] ?? 1,
  });
  thresholds.forEach((threshold, index) => {
    for (let ink = 0; ink <= 254; ink += 1) {
      // One byte of slack either side of the crossing covers the rounding of both operands.
      const marked = ink + (tile[index] ?? 0) >= 255;
      if (coverageOf((ink - 1) / 255) > threshold) assert.ok(marked);
      if (coverageOf((ink + 1) / 255) < threshold) assert.ok(!marked);
    }
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme} bakes ink that follows the field toward its inked end`, () => {
    const maps = bakeDitherPoster(sweep(), theme, new BayerPreset("heavy"), palette, { color: [1, 1, 1], opacity: 0 });
    assert.equal(maps.ink.length, maps.width * maps.height);
    assert.equal(maps.high.length, maps.ink.length * 3);
    const [left = 0, right = 0] = [maps.ink[0], maps.ink[maps.width - 1]];
    assert.ok(theme === "light" ? left > right : left < right);
    assert.ok(maps.ink.every((value) => value <= 254));
  });
}

test("each listed density sizes the tile to whole device pixels per cell", () => {
  const rule = ditherPosterRule(".poster", {
    tile: "tile",
    cells: 8,
    cellSize: 1.5,
    themes: { light: { field: "a", ink: "b", high: "c", low: "d" }, dark: { field: "e", ink: "f", high: "g", low: "h" } },
  });
  for (const [density, size] of [[1, 16], [2, 12], [3, 13.333]] as const) {
    assert.ok(rule.includes(`--poster-tile-size:${String(size)}px`));
    assert.ok(Math.abs(size * density / 8 - Math.round(size * density / 8)) < 0.01);
  }
  assert.ok(rule.includes('.dark .poster{--poster-field:url("e")'));
});
