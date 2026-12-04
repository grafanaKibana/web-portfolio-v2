import sharp from "sharp";

/** Minimal raster target retaining Still's fractional colors until final quantization. */
export class StillCanvas {
  width = 3840;
  height = 2520;
  pixels = null;

  /** Supplies the raster operations used by the static Still painter.
   * @returns Drawing context backed by this canvas pixel buffer.
   */
  getContext() {
    return {
      /** Discards previously painted pixels. */
      clearRect: () => { this.pixels = null; },
      /** Allocates a high-precision RGBA raster to avoid rounding the gradient prematurely.
       * @param width - Raster width in pixels.
       * @param height - Raster height in pixels.
       * @returns Dimensions and a zero-filled floating-point pixel buffer.
       */
      createImageData: (width, height) => ({ width, height, data: new Float32Array(width * height * 4) }),
      /** Stores the raster produced by the Still painter.
       * @param image - Image data containing painted pixels.
       */
      putImageData: (image) => { this.pixels = image.data; },
    };
  }
}

/**
 * Rounds fractional RGB with deterministic sub-byte dithering, preserving neutral colors and alpha.
 * @param pixels - Floating-point RGBA channels in the byte range.
 * @returns Dithered RGBA bytes for encoding.
 */
export function quantizeRgba(pixels) {
  const output = new Uint8ClampedArray(pixels.length);
  let seed = 1977;
  for (let index = 0; index < pixels.length; index += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const dither = seed / 4294967296 - 0.5;
    for (let channel = 0; channel < 3; channel += 1) {
      output[index + channel] = Math.round(pixels[index + channel] + dither);
    }
    output[index + 3] = pixels[index + 3];
  }
  return output;
}

/**
 * Encodes a dithered field losslessly so compression cannot merge neighboring dark shades again.
 * @param pixels - High-precision RGBA field.
 * @param width - Pixel width.
 * @param height - Pixel height.
 * @returns Independently cacheable WebP bytes.
 */
export async function encodeStillImage(pixels, width, height) {
  return sharp(quantizeRgba(pixels), { raw: { width, height, channels: 4 } })
    .webp({ lossless: true })
    .toBuffer();
}

/**
 * Averages whole blocks of a field into one pixel each, in a fixed order so every platform produces the same bytes.
 * @param pixels - High-precision RGBA field.
 * @param width - Pixel width, a multiple of the factor.
 * @param height - Pixel height, a multiple of the factor.
 * @param factor - Block side in pixels.
 * @returns Opaque RGB bytes of the reduced field, with its width and height.
 */
export function reduceField(pixels, width, height, factor) {
  const reducedWidth = width / factor;
  const reducedHeight = height / factor;
  const output = new Uint8ClampedArray(reducedWidth * reducedHeight * 3);
  for (let y = 0; y < reducedHeight; y += 1) {
    for (let x = 0; x < reducedWidth; x += 1) {
      for (let channel = 0; channel < 3; channel += 1) {
        let sum = 0;
        for (let row = 0; row < factor; row += 1) {
          const start = ((y * factor + row) * width + x * factor) * 4 + channel;
          for (let column = 0; column < factor; column += 1) sum += pixels[start + column * 4];
        }
        output[(y * reducedWidth + x) * 3 + channel] = Math.round(sum / (factor * factor));
      }
    }
  }
  return { pixels: output, width: reducedWidth, height: reducedHeight };
}

/**
 * Encodes a quarter-size, grain-free copy of a field for renderers that only sample it heavily smoothed.
 * @param pixels - High-precision RGBA field.
 * @param width - Pixel width.
 * @param height - Pixel height.
 * @returns Compact WebP bytes.
 */
export async function encodeSmoothedField(pixels, width, height) {
  const reduced = reduceField(pixels, width, height, 4);
  return sharp(reduced.pixels, { raw: { width: reduced.width, height: reduced.height, channels: 3 } })
    .webp({ quality: 88 })
    .toBuffer();
}

/**
 * Encodes the hero fade with spatial alpha dithering to avoid horizontal compositing bands.
 * @param stops - Ordered vertical fade positions and opacities.
 * @returns A lossless alpha texture, transparent at the top and opaque at the bottom.
 */
export async function encodeHeroFade(stops) {
  const width = 256;
  const height = 2048;
  const pixels = new Uint8Array(width * height * 4).fill(255);
  let seed = 12345;
  let stop = 0;
  for (let y = 0; y < height; y += 1) {
    const position = y / (height - 1);
    while (position > stops[stop + 1][0]) stop += 1;
    const [start, startAlpha] = stops[stop];
    const [end, endAlpha] = stops[stop + 1];
    const alpha = (startAlpha + (endAlpha - startAlpha) * (position - start) / (end - start)) * 255;
    // Keep the mean fade intact without clipping noise at either endpoint.
    const amplitude = Math.min(16, alpha * 2, (255 - alpha) * 2);
    for (let x = 0; x < width; x += 1) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      pixels[(y * width + x) * 4 + 3] = Math.round(alpha + ((seed >>> 0) / 4294967296 - 0.5) * amplitude);
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true })
    .toBuffer();
}

/**
 * Redraws a reduced field as ordered two-tone marks with the hero dither's tone mapping, without ambient motion.
 * @param field - Opaque RGB bytes, one pixel per mark cell.
 * @param columns - Cells across.
 * @param rows - Cells down.
 * @param look - Normalized ramp from the page end to the ink end, field brightness mapped to zero and full ink, preset tone, page color, cell thresholds, and the page fade at a normalized position.
 * @returns Opaque RGB bytes, one pixel per cell.
 */
export function ditherField(field, columns, rows, look) {
  const { ramp, range: [near, far], tone, page, threshold, fade } = look;
  const output = new Uint8ClampedArray(columns * rows * 3);
  /**
   * Limits a value to the unit interval.
   * @param value - Any number.
   * @returns The nearest value between zero and one.
   */
  const clamp = (value) => Math.min(Math.max(value, 0), 1);
  /**
   * Blends two colors channel by channel.
   * @param from - Color at zero.
   * @param to - Color at one.
   * @param amount - Share of the second color.
   * @returns The blended color.
   */
  const mix = (from, to, amount) => from.map((channel, index) => channel + (to[index] - channel) * amount);
  /**
   * Reads the ramp between its evenly spaced stops.
   * @param value - Tone, clamped to the unit interval.
   * @returns The interpolated ramp color.
   */
  const rampAt = (value) => {
    const position = clamp(value) * (ramp.length - 1);
    const index = Math.min(Math.floor(position), ramp.length - 2);
    return mix(ramp[index], ramp[index + 1], position - index);
  };
  const thin = tone.fade === "thin";
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const offset = (row * columns + column) * 3;
      const color = [field[offset] / 255, field[offset + 1] / 255, field[offset + 2] / 255];
      const faded = fade((column + 0.5) / columns, (row + 0.5) / rows);
      const settled = mix(color, page, faded);
      const luma = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2];
      let ink = clamp((clamp((luma - near) / (far - near)) - 0.5) * tone.contrast + 0.5 + tone.bias);
      if (thin) ink *= 1 - faded;
      const coverage = (0.5 + (ink - 0.5) * 0.7) * clamp(ink / 0.1) ** 2 * (3 - 2 * clamp(ink / 0.1));
      const low = thin ? mix(rampAt(ink - tone.depth), settled, faded) : rampAt(ink - tone.depth);
      const mark = coverage >= threshold(column, row) ? rampAt(ink + tone.depth) : low;
      const result = mix(settled, thin ? mark : mix(mark, settled, faded), tone.strength);
      for (let channel = 0; channel < 3; channel += 1) output[offset + channel] = Math.round(result[channel] * 255);
    }
  }
  return output;
}

/**
 * Encodes one-pixel-per-cell marks as a lossless image with square cells of a whole pixel size.
 * @param cells - Opaque RGB bytes, one pixel per cell.
 * @param columns - Cells across.
 * @param rows - Cells down.
 * @param size - Cell side in output pixels.
 * @returns PNG bytes.
 */
export async function encodeMarks(cells, columns, rows, size) {
  return sharp(cells, { raw: { width: columns, height: rows, channels: 3 } })
    .resize(columns * size, rows * size, { kernel: "nearest" })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}
