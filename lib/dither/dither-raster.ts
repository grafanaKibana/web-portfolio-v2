import type { DitherPreset } from "./dither-preset";

/** Inputs for one dithered drawing on a canvas. */
export type DitheredDrawing = {
  /** CSS color of the marks. */
  ink: string;
  /** Characters glyph presets cycle through along each row. */
  glyphs: string;
  /**
   * Paints the coverage to dither; only alpha is read.
   * @param context - Scratch context scaled to CSS pixels.
   * @param width - Drawing width in CSS pixels.
   * @param height - Drawing height in CSS pixels.
   */
  paint: (context: CanvasRenderingContext2D, width: number, height: number) => void;
};

/**
 * Redraws a canvas at device density with a drawing's coverage rendered as a preset's marks.
 * @param canvas - Target canvas, sized by CSS.
 * @param preset - Preset whose marks to draw.
 * @param drawing - Ink, glyph set, and coverage painter.
 * @returns Whether anything was drawn.
 */
export function drawDithered(canvas: HTMLCanvasElement, preset: DitherPreset, drawing: DitheredDrawing) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return false;
  const scale = Math.min(window.devicePixelRatio || 1, 3);
  const width = Math.round(rect.width * scale);
  const height = Math.round(rect.height * scale);
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return false;
  context.clearRect(0, 0, width, height);
  context.fillStyle = drawing.ink;
  preset.rasterize({
    context, width, height, scale, glyphs: drawing.glyphs,
    glyphFamily: getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "monospace",
    /**
     * Paints the drawing at the requested grid size and reads its alpha.
     * @param columns - Samples across.
     * @param rows - Samples down.
     * @returns Coverage in the unit interval, row by row.
     */
    coverage: (columns, rows) => {
      const scratch = document.createElement("canvas");
      scratch.width = columns;
      scratch.height = rows;
      const scratchContext = scratch.getContext("2d", { willReadFrequently: true });
      if (!scratchContext) return new Float32Array(columns * rows);
      scratchContext.setTransform(columns / rect.width, 0, 0, rows / rect.height, 0, 0);
      drawing.paint(scratchContext, rect.width, rect.height);
      const data = scratchContext.getImageData(0, 0, columns, rows).data;
      const alpha = new Float32Array(columns * rows);
      for (let index = 0; index < alpha.length; index += 1) alpha[index] = (data[index * 4 + 3] ?? 0) / 255;
      return alpha;
    },
  });
  return true;
}

/**
 * Fades a painted shape's coverage diagonally so ordered marks show its tone instead of a solid fill.
 * @param context - Context holding the painted shape.
 * @param width - Drawing width in CSS pixels.
 * @param height - Drawing height in CSS pixels.
 */
export function shadeCoverage(context: CanvasRenderingContext2D, width: number, height: number) {
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "rgb(0 0 0 / 100%)");
  gradient.addColorStop(1, "rgb(0 0 0 / 40%)");
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
}
