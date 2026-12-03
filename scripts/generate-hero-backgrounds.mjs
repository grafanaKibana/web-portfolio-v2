/** Generates first-paint hero images from the same Still painter and approved configuration. */
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { paintRecipe } from "../components/gradient-background/upstream/feral-gradient-runtime.jsx";
import { normalizeGradient } from "../components/gradient-background/gradient-background.helpers.ts";
import { heroContrast, heroDarkStillOptions, heroFadeStops, heroPalettes, heroStillOptions } from "../app/(home)/_components/hero/hero-background.config.ts";
import { hexToRgb } from "../app/(home)/_components/hero/hero-dither/hero-dither.helpers.ts";
import { bakeDitherPoster, bakeThresholdTile } from "../app/(home)/_components/hero/hero-dither/hero-dither.poster.ts";
import { activeDitherPreset } from "../lib/dither/dither.config.ts";
import { encodeHeroFade, encodeSmoothedField, encodeStillImage, reduceField, StillCanvas } from "./hero-background-image.mjs";

/**
 * Paints the Still field at 6× native detail, retaining its original 32:21 composition.
 * @param colors - Approved theme palette.
 * @param options - Theme-specific Still geometry and spatial grain.
 * @returns A lossless, dithered image of the field, a compact smoothed copy, and that copy's pixels.
 */
async function field(colors, options) {
  const canvas = new StillCanvas();
  const { recipe } = normalizeGradient({ variant: "still", colors, options, noise: 0, soften: 0 });
  paintRecipe(canvas, recipe);
  if (!canvas.pixels) throw new Error("Still painter produced no pixels.");
  return {
    full: await encodeStillImage(canvas.pixels, canvas.width, canvas.height),
    smooth: await encodeSmoothedField(canvas.pixels, canvas.width, canvas.height),
    reduced: reduceField(canvas.pixels, canvas.width, canvas.height, 4),
  };
}

/**
 * Encodes raw pixels as a data URL small enough to inline in the page.
 * @param pixels - Raw bytes.
 * @param width - Pixel width.
 * @param height - Pixel height.
 * @param channels - Bytes per pixel.
 * @param format - Lossless PNG for exact thresholds, or compact WebP for smooth maps.
 * @returns A base64 data URL.
 */
async function dataUrl(pixels, width, height, channels, format) {
  const image = sharp(pixels, { raw: { width, height, channels } });
  const bytes = await (format === "png" ? image.png({ compressionLevel: 9 }) : image.webp({ quality: 90 })).toBuffer();
  return `data:image/${format};base64,${bytes.toString("base64")}`;
}

/**
 * Bakes the active dither preset's tone spans and, for presets with a repeating threshold tile, the images of its script-free first frame.
 * @param fields - Compact field pixels for both themes.
 * @returns JSON bytes describing the bake, with nulls while dithering is off or the preset has no tile.
 */
async function ditherPoster(fields) {
  const preset = activeDitherPreset;
  const tile = preset?.thresholdTile() ?? null;
  const bake = { preset: preset?.id ?? null, luma: null, poster: null };
  if (preset) {
    const themes = {};
    bake.luma = {};
    for (const theme of ["light", "dark"]) {
      const { surface, veilOpacity } = heroContrast[theme];
      const maps = bakeDitherPoster(fields[theme], theme, preset, heroPalettes[theme], { color: hexToRgb(surface), opacity: veilOpacity });
      bake.luma[theme] = maps.luma.map((value) => Math.round(value * 1e6) / 1e6);
      themes[theme] = {
        ink: await dataUrl(maps.ink, maps.width, maps.height, 1, "webp"),
        high: await dataUrl(maps.high, maps.width, maps.height, 3, "webp"),
        low: await dataUrl(maps.low, maps.width, maps.height, 3, "webp"),
      };
    }
    // The static frame reproduces a thinning pattern at full strength; other tones wait for the live overlay.
    if (tile && preset.tone.fade === "thin" && preset.tone.strength === 1) {
      bake.poster = { tile: await dataUrl(bakeThresholdTile(tile), tile.cells, tile.cells, 1, "png"), cells: tile.cells, cellSize: tile.cellSize, ...themes };
    }
  }
  return Buffer.from(`${JSON.stringify(bake, null, 2)}\n`);
}

/** Reproduces the upstream seeded monochrome tile; CSS retains the requested noise opacity.
 * @returns Encoded monochrome grain tile as WebP bytes.
 */
async function noiseTile() {
  let seed = 1977;
  /** Returns the next deterministic upstream grain sample.
   * @returns Pseudorandom value in the half-open unit interval.
   */
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pixels = new Uint8Array(256 * 256);
  for (let index = 0; index < pixels.length; index += 1) {
    pixels[index] = Math.round((random() + random()) / 2 * 255);
  }
  return sharp(pixels, { raw: { width: 256, height: 256, channels: 1 } })
    .webp({ quality: 40 })
    .toBuffer();
}

const directory = new URL("../app/(home)/_components/hero/", import.meta.url);
const light = await field(heroPalettes.light, heroStillOptions);
const dark = await field(heroPalettes.dark, heroDarkStillOptions);
const noise = await noiseTile();
const fade = await encodeHeroFade(heroFadeStops);
let totalBytes = 0;
const outputs = {
  "hero-light.generated.webp": light.full,
  "hero-dark.generated.webp": dark.full,
  "hero-light-smooth.generated.webp": light.smooth,
  "hero-dark-smooth.generated.webp": dark.smooth,
  "hero-noise.generated.webp": noise,
  "hero-fade.generated.webp": fade,
  "hero-dither/hero-dither-poster.generated.json": await ditherPoster({ light: light.reduced, dark: dark.reduced }),
};
for (const [name, output] of Object.entries(outputs)) {
  const destination = new URL(name, directory);
  const previous = await readFile(destination).catch(() => null);
  if (process.argv.includes("--check")) {
    if (!previous?.equals(output)) throw new Error("Hero images are stale. Run npm run generate:hero-backgrounds.");
  } else if (!previous?.equals(output)) {
    await writeFile(destination, output);
  }
  totalBytes += output.length;
}
console.log(`Hero backgrounds ready (${Math.round(totalBytes / 1024)} KiB cacheable assets, both themes).`);
