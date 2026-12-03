import assert from "node:assert/strict";
import test from "node:test";
import { activeDitherPreset } from "./dither.config";
import { orderedMaskRule } from "./dither-mask";
import type { DitherPreset, RasterTarget } from "./dither-preset";
import { bayerThreshold, cellNoise } from "./dither";
import { BayerPreset } from "./presets/bayer.preset";
import { GlyphsPreset } from "./presets/glyphs.preset";
import { LinesPreset } from "./presets/lines.preset";

const presets: readonly DitherPreset[] = [new BayerPreset("bold"), new BayerPreset("heavy"), new LinesPreset(), new LinesPreset(45), new GlyphsPreset()];

for (const order of [4, 8] as const) {
  test(`a ${String(order)}×${String(order)} Bayer tile holds each threshold once and repeats`, () => {
    const values = new Set<number>();
    for (let y = 0; y < order; y += 1) for (let x = 0; x < order; x += 1) values.add(bayerThreshold(x, y, order));
    assert.equal(values.size, order * order);
    for (const value of values) assert.ok(value > 0 && value < 1);
    for (const [x, y] of [[0, 0], [3, 1], [-1, -2], [-order, 5]] as const) assert.equal(bayerThreshold(x, y, order), bayerThreshold(x + order, y - order, order));
  });
}

test("cell noise is deterministic and bounded", () => {
  for (const [x, y] of [[0, 0], [12, -7], [1024, 77]] as const) {
    assert.equal(cellNoise(x, y), cellNoise(x, y));
    assert.ok(cellNoise(x, y) >= 0 && cellNoise(x, y) < 1);
  }
});

test("presets have unique identifiers, define one mark function, and resolve a bounded tone", () => {
  assert.equal(new Set(presets.map((preset) => preset.id)).size, presets.length);
  for (const { shader, tone } of presets) {
    assert.equal(shader.match(/void mark\(vec2 pixel, out float on, out vec3 low, out vec3 high\)/g)?.length, 1);
    assert.ok(tone.cell >= 1 && tone.contrast > 0 && tone.tide.speed > 0);
    for (const value of [tone.depth, tone.strength, tone.tide.amount]) assert.ok(value >= 0 && value <= 1);
  }
});

test("preset uniforms are finite whether or not motion runs", () => {
  for (const preset of presets) for (const moving of [true, false]) for (const value of Object.values(preset.uniforms(moving))) assert.ok(Number.isFinite(value));
});

test("the active preset is one of the presets or off", () => {
  assert.ok(activeDitherPreset === null || presets.some((preset) => preset.id === activeDitherPreset?.id));
});

/**
 * Rasterizes uniform coverage into a counting stand-in canvas.
 * @param preset - Preset to rasterize.
 * @param level - Uniform coverage.
 * @returns Share of the canvas area the preset filled.
 */
function filledShare(preset: DitherPreset, level: number) {
  const width = 96;
  const height = 96;
  let filled = 0;
  const context = {
    /**
     * Counts filled area.
     * @param _x - Left edge.
     * @param _y - Top edge.
     * @param w - Width.
     * @param h - Height.
     */
    fillRect: (_x: number, _y: number, w: number, h: number) => { filled += w * h; },
  } as unknown as CanvasRenderingContext2D;
  const target: RasterTarget = {
    context, width, height, scale: 2, glyphs: "10", glyphFamily: "monospace",
    /**
     * Returns uniform coverage.
     * @param columns - Samples across.
     * @param rows - Samples down.
     * @returns The level at every sample.
     */
    coverage: (columns, rows) => new Float32Array(columns * rows).fill(level),
  };
  preset.rasterize(target);
  return filled / (width * height);
}

for (const preset of [new BayerPreset("heavy"), new LinesPreset(), new LinesPreset(45)]) {
  // A 9-pixel line pitch quantizes coverage in ninths, so the tolerance allows one step.
  test(`${preset.id} fills about as much area as its coverage`, () => {
    for (const level of [0, 0.25, 0.5, 0.75, 1]) assert.ok(Math.abs(filledShare(preset, level) - level) < 0.12);
  });
}

test("an ordered mask rule pairs every layer with a size, repeat, and composite, and ramps tone across the tile levels", () => {
  const tile = new BayerPreset("heavy").thresholdTile();
  for (const levels of [4, 16]) {
    const rule = orderedMaskRule(".target", tile, 0.4, levels);
    /**
     * Reads one property's value from the rule.
     * @param property - CSS property name.
     * @returns Its declared value.
     */
    const value = (property: string) => new RegExp(`${property}:([^;}]*)`).exec(rule)?.[1] ?? "";
    const images = value("mask-image").split(/,\s*(?=url|linear-gradient)/);
    assert.equal(images.length, levels * 2 - 1);
    for (const property of ["mask-size", "mask-repeat", "mask-composite"]) assert.equal(value(property).split(",").length, images.length);
    assert.match(images[0] ?? "", /#000 100\.00%/);
    assert.match(images.at(-1) ?? "", /#000 0\.00%/);
    const cells = images.filter((image) => image.startsWith("url")).map((image) => decodeURIComponent(image).split("h1v1h-1z").length - 1);
    for (let index = 1; index < cells.length; index += 1) assert.ok((cells[index] ?? 0) >= (cells[index - 1] ?? 0));
  }
});
