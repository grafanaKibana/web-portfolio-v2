import { preload } from "react-dom";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { HeroDitherCanvas } from "./hero-dither.canvas";
import { type DitherPosterBake, ditherPosterRule } from "./hero-dither.poster";
import bake from "./hero-dither-poster.generated.json";
import styles from "./hero-dither.module.scss";

/**
 * Adds the active dither preset's overlay to the hero, over a static frame of the same marks where the preset allows one, or nothing while dithering is off.
 * @param sources - Compact smoothed light and dark field images.
 * @param sourceWidth - Width of the original field images the compact copies stand in for.
 * @returns The static frame and overlay, or nothing.
 * @throws When the baked tone spans belong to another preset.
 */
export function HeroDither({ sources, sourceWidth }: { sources: { light: string; dark: string }; sourceWidth: number }) {
  if (!activeDitherPreset) return null;
  const { preset, luma, poster } = bake as DitherPosterBake;
  if (preset !== activeDitherPreset.id || !luma) throw new Error("Hero dither bake is stale. Run npm run generate:hero-backgrounds.");
  // Both fields are a few kilobytes, so fetching them while the page parses lets the overlay draw as soon as it hydrates, in either theme.
  for (const source of [sources.light, sources.dark]) preload(source, { as: "image" });
  return (
    <>
      {poster ? (
        // Drawn by CSS alone from the first paint, so the marks never wait for the overlay's script; the overlay then replaces an identical frame.
        <div aria-hidden="true" className={styles.poster} data-slot="hero-dither-poster">
          <style dangerouslySetInnerHTML={{ __html: ditherPosterRule(`.${styles.poster ?? ""}`, {
            tile: poster.tile,
            cells: poster.cells,
            cellSize: poster.cellSize,
            themes: { light: { field: sources.light, ...poster.light }, dark: { field: sources.dark, ...poster.dark } },
          }) }} />
          <div className={styles.settled} />
          <div className={styles.low} />
          <div className={styles.off} />
          <div className={styles.marks}><div className={styles.on} /></div>
        </div>
      ) : null}
      <HeroDitherCanvas sources={sources} sourceWidth={sourceWidth} luma={luma} />
    </>
  );
}
