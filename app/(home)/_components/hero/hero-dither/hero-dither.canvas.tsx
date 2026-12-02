"use client";

import { useEffect, useRef } from "react";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { heroPalettes } from "../hero-background.config";
import { HeroDitherHeader } from "./hero-dither.header";
import { HeroDitherRenderer } from "./hero-dither.renderer";
import styles from "./hero-dither.module.scss";

/**
 * Layers the active dither preset over the static hero and shapes the header blur to match.
 * @param sources - Small light and dark field images.
 * @param sourceWidth - Width of the original field images the small copies stand in for.
 * @returns A decorative overlay canvas.
 */
export function HeroDitherCanvas({ sources, sourceWidth }: { sources: { light: string; dark: string }; sourceWidth: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { light, dark } = sources;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeDitherPreset) return;
    const renderer = new HeroDitherRenderer(canvas, activeDitherPreset, { sources: { light, dark }, sourceWidth, palettes: heroPalettes });
    const header = new HeroDitherHeader(canvas);
    renderer.start();
    header.start();
    return () => {
      header.dispose();
      renderer.dispose();
    };
  }, [light, dark, sourceWidth]);

  return <canvas aria-hidden="true" ref={canvasRef} className={styles.canvas} data-dither-state="off" data-opening-pending="" />;
}
