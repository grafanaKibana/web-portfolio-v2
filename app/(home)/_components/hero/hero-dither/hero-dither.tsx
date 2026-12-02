import { getImageProps, type StaticImageData } from "next/image";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { HeroDitherCanvas } from "./hero-dither.canvas";

/** Field width the overlay asks the image optimizer for, at twice this rendered width. */
const SMALL_FIELD_WIDTH = 540;

/**
 * Resolves a small optimized copy of a field image; the overlay only samples it heavily smoothed, so it decodes a fraction of the original.
 * @param image - Statically imported field image.
 * @returns The optimized image URL.
 */
function smallField(image: StaticImageData) {
  return getImageProps({ src: image, alt: "", width: SMALL_FIELD_WIDTH, height: Math.round(SMALL_FIELD_WIDTH * image.height / image.width) }).props.src;
}

/**
 * Adds the active dither preset's overlay to the hero, or nothing while dithering is off.
 * @param sources - Statically imported light and dark field images.
 * @returns The overlay, or nothing.
 */
export function HeroDither({ sources }: { sources: { light: StaticImageData; dark: StaticImageData } }) {
  return activeDitherPreset
    ? <HeroDitherCanvas sources={{ light: smallField(sources.light), dark: smallField(sources.dark) }} sourceWidth={sources.light.width} />
    : null;
}
