"use client";

import { useEffect, useRef } from "react";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { observeDarkTheme } from "@/lib/dither/dither";
import { drawDithered, shadeCoverage } from "@/lib/dither/dither-raster";

/**
 * Redraws the N/R mark through the active dither preset over the vector mark, which stays visible until the marks are drawn.
 * @param className - Placement over the vector mark, plus the ink color.
 * @returns A decorative canvas, or nothing while dithering is off.
 */
export function DitheredMark({ className }: { className: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const preset = activeDitherPreset;
    if (!canvas || !preset) return;
    let active = true;
    let decoded = false;
    const image = new Image();
    image.src = "/brand/mark.svg";
    /** Redraws the marks for the current size and ink once the mark has decoded. */
    const draw = () => {
      if (!active || !decoded) return;
      const drawn = drawDithered(canvas, preset, {
        ink: getComputedStyle(canvas).color,
        glyphs: "10",
        /**
         * Paints the decoded mark, shaded diagonally.
         * @param context - Coverage context in CSS pixels.
         * @param width - Drawing width.
         * @param height - Drawing height.
         */
        paint: (context, width, height) => {
          context.drawImage(image, 0, 0, width, height);
          shadeCoverage(context, width, height);
        },
      });
      if (drawn) canvas.dataset.ready = "";
    };
    image.decode().then(() => {
      decoded = true;
      draw();
    }, () => undefined);
    const resize = new ResizeObserver(draw);
    resize.observe(canvas);
    const stopTheme = observeDarkTheme(draw);
    return () => {
      active = false;
      resize.disconnect();
      stopTheme();
    };
  }, []);

  return activeDitherPreset ? <canvas aria-hidden="true" ref={canvasRef} className={className} /> : null;
}
