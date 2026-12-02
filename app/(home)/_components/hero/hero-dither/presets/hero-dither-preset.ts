/** Tone settings every hero dither preset shares. */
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

/** One hero dither look: the shared tone plus GLSL that turns ink into marks; subclasses add parameters as uniforms or a texture. */
export abstract class HeroDitherPreset {
  /** Resolved tone: shared defaults with this preset's overrides. */
  readonly tone: DitherTone;

  /**
   * GLSL that defines `void mark(vec2 pixel, out float on, out vec3 low, out vec3 high)` and declares any uniforms it reads.
   * It can call the base shader's `inkAt`, `coverageOf`, `rampAt`, `bayer`, `hash`, and `gradientNoise`.
   */
  abstract readonly shader: string;

  /**
   * Names the preset and overrides any shared tone settings.
   * @param id - Stable identifier, also used for storage.
   * @param label - Name shown in the preview control.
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
}
