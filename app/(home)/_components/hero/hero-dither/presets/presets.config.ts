import { BayerPreset } from "./bayer.preset";
import { GlyphsPreset } from "./glyphs.preset";
import type { HeroDitherPreset } from "./hero-dither-preset";
import { LinesPreset } from "./lines.preset";

/** Presets offered by the preview control, in display order; removing an entry and its file removes the preset entirely. */
export const heroDitherPresets: readonly HeroDitherPreset[] = [
  new BayerPreset("bold"),
  new BayerPreset("heavy"),
  new LinesPreset(),
  new GlyphsPreset(),
];
