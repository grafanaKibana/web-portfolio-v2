import { preload } from "react-dom";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { HeroDitherCanvas } from "./hero-dither.canvas";

/**
 * Adds the active dither preset's overlay to the hero, or nothing while dithering is off.
 * @param sources - Compact smoothed light and dark field images.
 * @param sourceWidth - Width of the original field images the compact copies stand in for.
 * @returns The overlay, or nothing.
 */
export function HeroDither({ sources, sourceWidth }: { sources: { light: string; dark: string }; sourceWidth: number }) {
  if (!activeDitherPreset) return null;
  // Both fields are a few kilobytes, so fetching them while the page parses lets the overlay draw as soon as it hydrates, in either theme.
  for (const source of [sources.light, sources.dark]) preload(source, { as: "fetch", crossOrigin: "anonymous" });
  return <HeroDitherCanvas sources={sources} sourceWidth={sourceWidth} />;
}
