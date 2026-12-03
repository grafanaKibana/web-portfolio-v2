"use client";

import { useCallback } from "react";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { heroPalettes } from "../hero-background.config";
import { type HeroDitherInputs, HeroDitherRenderer } from "./hero-dither.renderer";
import styles from "./hero-dither.module.scss";

/**
 * Layers the active dither preset over the static hero.
 * @param sources - Small light and dark field images.
 * @param sourceWidth - Width of the original field images the small copies stand in for.
 * @param luma - Per-theme field brightness mapped to zero ink, then to full ink.
 * @returns A decorative overlay canvas.
 */
export function HeroDitherCanvas({ sources, sourceWidth, luma }: Pick<HeroDitherInputs, "sources" | "sourceWidth" | "luma">) {
  const { light, dark } = sources;
  const [lightNear, lightFar] = luma.light;
  const [darkNear, darkFar] = luma.dark;
  // A ref callback runs as the canvas is committed, ahead of the passive effects queued behind the rest of the page's hydration.
  const attach = useCallback((canvas: HTMLCanvasElement) => {
    if (!activeDitherPreset) return;
    const renderer = new HeroDitherRenderer(canvas, activeDitherPreset, {
      sources: { light, dark },
      sourceWidth,
      palettes: heroPalettes,
      luma: { light: [lightNear, lightFar], dark: [darkNear, darkFar] },
    });
    renderer.start();
    return () => { renderer.dispose(); };
  }, [light, dark, sourceWidth, lightNear, lightFar, darkNear, darkFar]);

  return <canvas aria-hidden="true" ref={attach} className={styles.canvas} data-dither-state="off" data-opening-pending="" />;
}
