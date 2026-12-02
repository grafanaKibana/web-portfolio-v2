import { activeDitherPreset } from "@/lib/dither/dither.config";
import { HeroDitherCanvas } from "./hero-dither.canvas";

/**
 * Adds the active dither preset's overlay to the hero, or nothing while dithering is off.
 * @param sources - Local light and dark field images.
 * @returns The overlay, or nothing.
 */
export function HeroDither({ sources }: { sources: { light: string; dark: string } }) {
  return activeDitherPreset ? <HeroDitherCanvas sources={sources} /> : null;
}
