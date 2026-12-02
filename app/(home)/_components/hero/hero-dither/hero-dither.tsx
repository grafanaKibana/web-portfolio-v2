import { getImageProps } from "next/image";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { HeroDitherCanvas } from "./hero-dither.canvas";

/**
 * Resolves a small optimized copy of a field image; the overlay only samples it heavily smoothed, so it decodes a fraction of the original.
 * @param source - Local field image URL.
 * @returns The optimized image URL.
 */
function smallField(source: string) {
  return getImageProps({ src: source, alt: "", width: 540, height: 354 }).props.src;
}

/**
 * Adds the active dither preset's overlay to the hero, or nothing while dithering is off.
 * @param sources - Local light and dark field images.
 * @returns The overlay, or nothing.
 */
export function HeroDither({ sources }: { sources: { light: string; dark: string } }) {
  return activeDitherPreset ? <HeroDitherCanvas sources={{ light: smallField(sources.light), dark: smallField(sources.dark) }} /> : null;
}
