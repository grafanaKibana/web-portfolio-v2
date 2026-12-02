import { type HeaderBell, paintBellAlpha } from "./hero-dither.helpers";
import { currentPreset, observePreset } from "./hero-dither.selection";

const HEADER_SELECTOR = '[data-slot="site-header"]';
const CONTROL_SELECTOR = "a, button";
const BELL_PROPERTY = "--hero-dither-bell";
const BELL_ATTRIBUTE = "data-hero-dither-bell";
// The fade is smooth, so a quarter-resolution mask scales up without visible steps.
const MASK_SCALE = 0.25;

/**
 * Measures the flipped bell hanging from the header's top edge around its visible controls, in header coordinates.
 * @param header - Site header.
 * @param depth - Depth at the center in CSS pixels.
 * @returns The bell, or null when no control is visible.
 */
function controlBell(header: HTMLElement, depth: number): HeaderBell | null {
  const origin = header.getBoundingClientRect().left;
  const boxes = [...header.querySelectorAll(CONTROL_SELECTOR)].map((control) => control.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
  if (boxes.length === 0) return null;
  const left = Math.min(...boxes.map((box) => box.left));
  const right = Math.max(...boxes.map((box) => box.right));
  // At 1.6 times the controls' half width the shoulders still hold about 70% of the depth over the outermost controls.
  return { centerX: (left + right) / 2 - origin, top: 0, halfWidth: (right - left) / 2 * 1.6 + 24, depth: Math.max(1, depth) };
}

/** Shapes the header's graded blur into a flipped bell around its controls while a dither preset draws the hero. */
export class HeroDitherHeader {
  private key = "";
  private url: string | null = null;
  private readonly cleanups: (() => void)[] = [];

  /**
   * Retains the overlay whose readiness gates the bell.
   * @param overlay - Dither overlay canvas inside the hero.
   */
  constructor(private readonly overlay: HTMLCanvasElement) {}

  /** Follows the preset, overlay readiness, and viewport size. */
  start() {
    /** Rebuilds the bell after a preset, readiness, or viewport change. */
    const sync = () => { this.sync(); };
    const readiness = new MutationObserver(sync);
    readiness.observe(this.overlay, { attributes: true, attributeFilter: ["data-dither-state"] });
    const resize = new ResizeObserver(sync);
    const header = document.querySelector(HEADER_SELECTOR);
    if (header) resize.observe(header);
    this.cleanups.push(
      observePreset(sync),
      () => { readiness.disconnect(); },
      () => { resize.disconnect(); },
    );
    this.sync();
  }

  /** Restores the header's own blur and stops observing. */
  dispose() {
    this.cleanups.splice(0).forEach((cleanup) => { cleanup(); });
    this.publish(null, "");
  }

  /** Publishes the bell mask for the current header geometry, or withdraws it when no preset is drawing. */
  private sync() {
    const header = document.querySelector<HTMLElement>(HEADER_SELECTOR);
    const box = header?.getBoundingClientRect();
    // The header's blur runs from the viewport top to 60% of the header's height below it.
    const bell = header && box && currentPreset() && this.overlay.dataset.ditherState === "ready" ? controlBell(header, box.bottom + box.height * 0.6) : null;
    const width = box?.width ?? 0;
    const key = bell ? [width, bell.centerX, bell.halfWidth, bell.depth].join(":") : "";
    if (key === this.key) return;
    if (!bell) {
      this.publish(null, "");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * MASK_SCALE);
    canvas.height = Math.ceil(bell.depth * MASK_SCALE);
    canvas.getContext("2d")?.putImageData(new ImageData(paintBellAlpha(canvas.width, canvas.height, MASK_SCALE, bell), canvas.width, canvas.height), 0, 0);
    this.key = key;
    canvas.toBlob((blob) => {
      if (blob && key === this.key) this.publish(URL.createObjectURL(blob), key);
    });
  }

  /**
   * Swaps the published mask, releasing the previous one.
   * @param url - New mask image URL, or null to withdraw it.
   * @param key - Geometry the mask was built for.
   */
  private publish(url: string | null, key: string) {
    const root = document.documentElement;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = url;
    this.key = key;
    if (url) {
      root.style.setProperty(BELL_PROPERTY, `url("${url}")`);
      root.setAttribute(BELL_ATTRIBUTE, "");
    } else {
      root.style.removeProperty(BELL_PROPERTY);
      root.removeAttribute(BELL_ATTRIBUTE);
    }
  }
}
