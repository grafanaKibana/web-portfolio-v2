"use client";

import { useEffect, useRef } from "react";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { heroPalettes } from "../hero-background.config";
import { HeroDitherHeader } from "./hero-dither.header";
import { HeroDitherRenderer } from "./hero-dither.renderer";
import styles from "./hero-dither.module.scss";

/**
 * Layers the active dither preset over the static hero and shapes the header blur to match.
 * @param sources - Local light and dark field images.
 * @returns A decorative overlay canvas.
 */
export function HeroDitherCanvas({ sources }: { sources: { light: string; dark: string } }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { light, dark } = sources;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeDitherPreset) return;
    const renderer = new HeroDitherRenderer(canvas, activeDitherPreset, { sources: { light, dark }, palettes: heroPalettes });
    const header = new HeroDitherHeader(canvas);
    renderer.start();
    header.start();
    return () => {
      header.dispose();
      renderer.dispose();
    };
  }, [light, dark]);

  return <canvas aria-hidden="true" ref={canvasRef} className={styles.canvas} data-dither-state="off" />;
}
