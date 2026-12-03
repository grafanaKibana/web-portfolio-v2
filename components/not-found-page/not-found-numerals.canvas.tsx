"use client";

import { useEffect, useRef } from "react";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { observeDarkTheme } from "@/lib/dither/dither";
import { drawDithered, shadeCoverage } from "@/lib/dither/dither-raster";

const LABEL = "404";

/**
 * Draws a large decorative 404 through presets whose marks a static mask cannot express.
 * @returns A decorative canvas, or nothing while dithering is off.
 */
export function NotFoundNumeralsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const preset = activeDitherPreset;
    if (!canvas || !preset) return;
    let active = true;
    /** Redraws the numerals for the current size, font, and ink. */
    const draw = () => {
      if (!active) return;
      const style = getComputedStyle(canvas);
      drawDithered(canvas, preset, {
        ink: style.color,
        glyphs: LABEL,
        /**
         * Paints the label sized to the canvas, shaded diagonally.
         * @param context - Coverage context in CSS pixels.
         * @param width - Drawing width.
         * @param height - Drawing height.
         */
        paint: (context, width, height) => {
          const size = height * 0.92;
          context.font = `600 ${String(size)}px ${style.fontFamily}`;
          const fit = Math.min(1, width / context.measureText(LABEL).width);
          context.font = `600 ${String(size * fit)}px ${style.fontFamily}`;
          context.textBaseline = "alphabetic";
          context.fillText(LABEL, 0, height * 0.86);
          shadeCoverage(context, width, height);
        },
      });
    };
    void document.fonts.ready.then(draw);
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    const stopTheme = observeDarkTheme(draw);
    return () => {
      active = false;
      resize.disconnect();
      stopTheme();
    };
  }, []);

  return activeDitherPreset ? <canvas aria-hidden="true" ref={canvasRef} className="mb-6 block h-28 w-full max-w-sm text-foreground lg:h-36" /> : null;
}
