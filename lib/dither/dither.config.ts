import type { DitherPreset } from "./dither-preset";
import { BayerPreset } from "./presets/bayer.preset";

/** The dither applied to the hero field, the opening mark, and the not-found numerals; null turns dithering off everywhere. */
export const activeDitherPreset: DitherPreset | null = new BayerPreset("heavy");
