import { HeroDitherCanvas } from "./hero-dither.canvas";

/** Dither presets are previewed on Vercel preview deployments, or locally with `DITHER_PREVIEW=1`. */
const preview = process.env.VERCEL_ENV === "preview" || process.env.DITHER_PREVIEW === "1";

/**
 * Adds the dither preset preview to the hero outside production.
 * @param sources - Local light and dark field images.
 * @returns The preview overlay and its control, or nothing in production.
 */
export function HeroDither({ sources }: { sources: { light: string; dark: string } }) {
  return preview ? <HeroDitherCanvas sources={sources} /> : null;
}
