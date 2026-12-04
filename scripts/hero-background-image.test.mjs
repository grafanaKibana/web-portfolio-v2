import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import { heroFadeStops } from "../app/(home)/_components/hero/hero-background.config.ts";

import {
  ditherField,
  encodeHeroFade,
  encodeMarks,
  encodeStillImage,
  quantizeRgba,
  reduceField,
  StillCanvas,
} from "./hero-background-image.mjs";

test("fade dithering preserves clear and opaque endpoints without organizing alpha into rows", async () => {
  const encoded = await encodeHeroFade(heroFadeStops);
  assert.deepEqual(encoded, await encodeHeroFade(heroFadeStops));
  const { data, info } = await sharp(encoded).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rowMeans = [];
  for (let y = 0; y < info.height; y += 1) {
    const alpha = Array.from({ length: info.width }, (_, x) => data[(y * info.width + x) * 4 + 3]);
    const mean = alpha.reduce((sum, value) => sum + value, 0) / info.width;
    rowMeans.push(mean);
    if (y === 0) assert.ok(alpha.every((value) => value === 0));
    if (y === info.height - 1) assert.ok(alpha.every((value) => value === 255));
    if (mean > 16 && mean < 239) {
      assert.ok(new Set(alpha).size > 2, "Intermediate opacity must vary across each row.");
      assert.ok(Math.max(...alpha) - Math.min(...alpha) <= 16, "Fade texture must retain low-amplitude grain.");
    }
  }
  let previousMean = 0;
  for (let y = 0; y < rowMeans.length; y += 32) {
    const rows = rowMeans.slice(y, y + 32);
    const mean = rows.reduce((sum, value) => sum + value, 0) / rows.length;
    assert.ok(mean >= previousMean, "Spatially averaged opacity must progress smoothly toward the page.");
    previousMean = mean;
  }
  assert.ok(rowMeans[Math.floor(info.height / 2)] > 0 && rowMeans[Math.floor(info.height / 2)] < 255);
});

test("Still canvas preserves fractional color channels until final quantization", () => {
  const canvas = new StillCanvas();
  canvas.width = 2;
  canvas.height = 1;
  const context = canvas.getContext();
  const image = context.createImageData(canvas.width, canvas.height);

  image.data[0] = 12.25;
  context.putImageData(image);

  assert.equal(canvas.pixels[0], 12.25);
});

test("RGB dithering returns deterministic byte-bounded output", () => {
  const pixels = new Float32Array(4096 * 4);
  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = index % 8 === 0 ? -4.5 : 20.25;
    pixels[index + 1] = 80.5;
    pixels[index + 2] = index % 12 === 0 ? 260.5 : 140.75;
    pixels[index + 3] = 255;
  }

  const first = quantizeRgba(pixels);
  const second = quantizeRgba(pixels);

  assert.deepEqual(first, second);
  assert.ok(first.every((channel) => channel >= 0 && channel <= 255));
});

test("RGB dithering preserves neutral color and the source mean", () => {
  const pixelCount = 65_536;
  const pixels = new Float32Array(pixelCount * 4);
  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = 48.25;
    pixels[index + 1] = 48.25;
    pixels[index + 2] = 48.25;
    pixels[index + 3] = 255;
  }

  const quantized = quantizeRgba(pixels);
  const levels = new Set();
  let sum = 0;
  for (let index = 0; index < quantized.length; index += 4) {
    assert.equal(quantized[index], quantized[index + 1]);
    assert.equal(quantized[index], quantized[index + 2]);
    assert.ok(quantized[index] === 48 || quantized[index] === 49);
    levels.add(quantized[index]);
    sum += quantized[index];
  }

  assert.deepEqual(levels, new Set([48, 49]));
  assert.ok(Math.abs(sum / pixelCount - 48.25) < 0.01);
});

test("RGB dithering leaves alpha unchanged", () => {
  const pixels = new Float32Array([
    10.25, 20.5, 30.75, 0,
    40.25, 50.5, 60.75, 64,
    70.25, 80.5, 90.75, 128,
    100.25, 110.5, 120.75, 255,
  ]);

  const quantized = quantizeRgba(pixels);

  assert.deepEqual(
    [quantized[3], quantized[7], quantized[11], quantized[15]],
    [0, 64, 128, 255],
  );
});

test("lossless WebP preserves every generated RGB byte", async () => {
  const width = 8;
  const height = 4;
  const pixels = new Float32Array(width * height * 4);
  const expected = new Uint8Array(width * height * 3);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const source = pixel * 4;
    const target = pixel * 3;
    pixels[source] = expected[target] = 20 + pixel % 3;
    pixels[source + 1] = expected[target + 1] = 36 + pixel % 5;
    pixels[source + 2] = expected[target + 2] = 52 + pixel % 7;
    pixels[source + 3] = 255;
  }

  const encoded = await encodeStillImage(pixels, width, height);
  const decoded = await sharp(encoded).removeAlpha().raw().toBuffer();

  assert.deepEqual(decoded, Buffer.from(expected));
});

test("field reduction averages whole blocks into opaque RGB", () => {
  const width = 8;
  const height = 4;
  const pixels = new Float32Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) pixels.set([index % width < 4 ? 10 : 200, 40.4, index, 255], index * 4);
  const reduced = reduceField(pixels, width, height, 4);
  assert.deepEqual([reduced.width, reduced.height, reduced.pixels.length], [2, 1, 6]);
  assert.deepEqual([...reduced.pixels.slice(0, 2)], [10, 40]);
  assert.deepEqual([...reduced.pixels.slice(3, 5)], [200, 40]);
  assert.equal(reduced.pixels[2], Math.round((0 + 1 + 2 + 3 + 8 + 9 + 10 + 11 + 16 + 17 + 18 + 19 + 24 + 25 + 26 + 27) / 16));
});

/**
 * Builds a synthetic dither look whose even columns mark at almost any coverage and odd columns at almost none.
 * @param faded - Share of the page color applied to every cell.
 * @returns Look settings for `ditherField`.
 */
function ditherLook(faded) {
  return {
    ramp: [[0, 0, 0], [1, 1, 1]],
    range: [0, 1],
    tone: { depth: 0.2, contrast: 1, bias: 0, strength: 1, fade: "thin" },
    page: [0.5, 0.25, 0.75],
    /**
     * Alternates near-zero and near-one thresholds by column.
     * @param column - Cell column.
     * @returns The cell's threshold.
     */
    threshold: (column) => (column % 2 === 0 ? 0.01 : 0.99),
    /** @returns The uniform page-color share. */
    fade: () => faded,
  };
}

test("dithered cells take the ink-side tone only where coverage reaches their threshold", () => {
  const field = new Uint8ClampedArray(4 * 3).fill(128);
  const marks = ditherField(field, 4, 1, ditherLook(0));
  const tones = [0, 3, 6, 9].map((offset) => marks[offset]);
  assert.deepEqual([tones[0], tones[1]], [tones[2], tones[3]]);
  assert.ok(tones[0] > 128 && tones[1] < 128);
});

test("fully faded cells settle on the page color whatever the field holds", () => {
  const field = Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 40, 160, 90]);
  const marks = ditherField(field, 3, 1, ditherLook(1));
  assert.deepEqual([...marks], [128, 64, 191, 128, 64, 191, 128, 64, 191]);
});

test("encoded marks repeat each cell over a whole-pixel square", async () => {
  const cells = Uint8ClampedArray.from([10, 20, 30, 200, 210, 220]);
  const decoded = await sharp(await encodeMarks(cells, 2, 1, 3)).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([decoded.info.width, decoded.info.height], [6, 3]);
  for (let pixel = 0; pixel < 18; pixel += 1) {
    assert.deepEqual([...decoded.data.subarray(pixel * 3, pixel * 3 + 3)], pixel % 6 < 3 ? [10, 20, 30] : [200, 210, 220]);
  }
});
