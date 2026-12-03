/** Tone settings every dither preset shares. */
export type DitherTone = {
  /** Mark cell size in CSS pixels. */
  cell: number;
  /** Palette distance between the two colors a mark mixes. */
  depth: number;
  /** Tone contrast around the middle of the field. */
  contrast: number;
  /** Tone shift toward the ink end of the palette. */
  bias: number;
  /** Share of the dithered result over the smooth field. */
  strength: number;
  /** Whether marks thin out into the page or the finished pattern fades smoothly. */
  fade: "thin" | "smooth";
  /** Tone swell strength and clock speed for ambient motion. */
  tide: { amount: number; speed: number };
};

/** Tone every preset starts from before its own overrides. */
const sharedTone: DitherTone = {
  cell: 1.5, depth: 0.2, contrast: 1.25, bias: 0.1, strength: 1, fade: "thin", tide: { amount: 0.5, speed: 0.6 },
};

/** A canvas a preset draws its marks into, with the drawing's coverage available at any grid size. */
export type RasterTarget = {
  /** Context of the device-pixel canvas, already filled with the ink color. */
  context: CanvasRenderingContext2D;
  /** Canvas width in device pixels. */
  width: number;
  /** Canvas height in device pixels. */
  height: number;
  /** Device pixels per CSS pixel. */
  scale: number;
  /**
   * Samples the drawing's coverage on an evenly spaced grid.
   * @param columns - Samples across.
   * @param rows - Samples down.
   * @returns Coverage in the unit interval, row by row.
   */
  coverage: (columns: number, rows: number) => Float32Array;
  /** Characters glyph presets cycle through along each row. */
  glyphs: string;
  /** Monospace font family for glyph marks. */
  glyphFamily: string;
};

/** A repeating square threshold map that a preset's marks follow, which lets static CSS masks draw them without JavaScript. */
export type ThresholdTile = {
  /** Cells along each side of the tile. */
  cells: number;
  /** Cell size in CSS pixels. */
  cellSize: number;
  /**
   * Gives one cell's threshold.
   * @param x - Cell column within the tile.
   * @param y - Cell row within the tile.
   * @returns A threshold in the unit interval; the cell shows where coverage exceeds it.
   */
  threshold: (x: number, y: number) => number;
};

/** One dither look: shared tone, GLSL for the hero field, and a CPU rasterizer for small marks; subclasses add their own parameters. */
export abstract class DitherPreset {
  /** Resolved tone: shared defaults with this preset's overrides. */
  readonly tone: DitherTone;

  /**
   * GLSL that defines `void mark(vec2 pixel, out float on, out vec3 low, out vec3 high)` and declares any uniforms it reads.
   * It can call the base shader's `inkAt`, `coverageOf`, `rampAt`, `bayer`, `hash`, and `gradientNoise`.
   */
  abstract readonly shader: string;

  /**
   * Names the preset and overrides any shared tone settings.
   * @param id - Stable identifier.
   * @param label - Human-readable name.
   * @param tone - Settings that differ from the shared tone.
   */
  constructor(readonly id: string, readonly label: string, tone: Partial<DitherTone> = {}) {
    this.tone = { ...sharedTone, ...tone };
  }

  /**
   * Supplies this preset's own uniform values.
   * @param _moving - Whether ambient motion runs.
   * @returns Uniform names mapped to float values.
   */
  uniforms(_moving: boolean): Readonly<Record<string, number>> {
    return {};
  }

  /** @returns A texture the shader samples as `u_presetTexture`, or null when the preset needs none. */
  texture(): Promise<TexImageSource> | null {
    return null;
  }

  /** @returns The tile static masks can repeat for this preset's marks, or null when its marks are not a repeating threshold map. */
  thresholdTile(): ThresholdTile | null {
    return null;
  }

  /**
   * Draws this preset's marks for a drawing's coverage on the CPU, for marks too small to warrant WebGL.
   * @param target - Canvas, coverage sampler, and glyph settings.
   */
  abstract rasterize(target: RasterTarget): void;
}
