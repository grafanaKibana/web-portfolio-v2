"use client";

import { useEffect, useRef } from "react";
import { heroPalettes } from "../hero-background.config";
import { HeroDitherHeader } from "./hero-dither.header";
import { HeroDitherRenderer } from "./hero-dither.renderer";
import { clearPreset, restorePreset } from "./hero-dither.selection";
import { HeroDitherSwitcher } from "./hero-dither.switcher";
import styles from "./hero-dither.module.scss";

/**
 * Layers the applied dither preset over the static hero and shapes the header blur to match; stays hidden while dithering is off.
 * @param sources - Local light and dark field images.
 * @returns A decorative overlay canvas and the preset control.
 */
export function HeroDitherCanvas({ sources }: { sources: { light: string; dark: string } }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { light, dark } = sources;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    restorePreset();
    const renderer = new HeroDitherRenderer(canvas, { sources: { light, dark }, palettes: heroPalettes });
    const header = new HeroDitherHeader(canvas);
    renderer.start();
    header.start();
    return () => {
      header.dispose();
      renderer.dispose();
      clearPreset();
    };
  }, [light, dark]);

  return (
    <>
      <canvas aria-hidden="true" ref={canvasRef} className={styles.canvas} data-dither-state="off" />
      <HeroDitherSwitcher />
    </>
  );
}
