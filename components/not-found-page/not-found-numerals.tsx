import { activeDitherPreset } from "@/lib/dither/dither.config";
import { orderedMaskRule } from "@/lib/dither/dither-mask";
import { NotFoundNumeralsCanvas } from "./not-found-numerals.canvas";

const tile = activeDitherPreset?.thresholdTile() ?? null;
const maskRule = tile ? orderedMaskRule('[data-slot="not-found-numerals"]', tile) : null;

/**
 * Shows a large decorative 404 through the active dither preset: a static mask when its marks repeat, otherwise a drawn canvas.
 * @returns The numerals, or nothing while dithering is off.
 */
export function NotFoundNumerals() {
  if (!activeDitherPreset) return null;
  if (!maskRule) return <NotFoundNumeralsCanvas />;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: maskRule }} />
      <p aria-hidden="true" className="mb-6 w-fit text-[clamp(6rem,20vw,11rem)] font-semibold leading-[0.85] tracking-tight text-foreground" data-slot="not-found-numerals">
        404
      </p>
    </>
  );
}
