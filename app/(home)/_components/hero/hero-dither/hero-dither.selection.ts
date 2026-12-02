import type { HeroDitherPreset } from "./presets/hero-dither-preset";
import { heroDitherPresets } from "./presets/presets.config";

const STORAGE_KEY = "portfolio-hero-dither";
const ATTRIBUTE = "data-hero-dither";

/**
 * Finds a preset by an untrusted identifier.
 * @param id - Candidate identifier.
 * @returns The matching preset, or null.
 */
export function findPreset(id: unknown): HeroDitherPreset | null {
  return heroDitherPresets.find((preset) => preset.id === id) ?? null;
}

/** @returns The preset applied to the document, or null when dithering is off. */
export function currentPreset() {
  return findPreset(document.documentElement.getAttribute(ATTRIBUTE));
}

/**
 * Applies a preset and remembers it, or turns dithering off.
 * @param id - Preset identifier, or null for off.
 */
export function choosePreset(id: string | null) {
  const preset = findPreset(id);
  if (preset) document.documentElement.setAttribute(ATTRIBUTE, preset.id);
  else document.documentElement.removeAttribute(ATTRIBUTE);
  try {
    if (preset) window.localStorage.setItem(STORAGE_KEY, preset.id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The choice still applies for this page view.
  }
}

/** Removes the applied preset from the document while keeping it remembered for the next visit. */
export function clearPreset() {
  document.documentElement.removeAttribute(ATTRIBUTE);
}

/** Applies the remembered preset, if any. */
export function restorePreset() {
  try {
    const id = window.localStorage.getItem(STORAGE_KEY);
    if (findPreset(id)) document.documentElement.setAttribute(ATTRIBUTE, id ?? "");
  } catch {
    // Previews stay off when storage is unavailable.
  }
}

/**
 * Calls back when the applied preset or the color theme changes, ignoring unrelated root class changes such as smooth-scroll state.
 * @param onChange - Receives the newly applied preset.
 * @returns A function that stops observing.
 */
export function observePreset(onChange: (preset: HeroDitherPreset | null) => void) {
  /** @returns The state observers react to. */
  const snapshot = () => `${currentPreset()?.id ?? "off"}:${String(document.documentElement.classList.contains("dark"))}`;
  let last = snapshot();
  const observer = new MutationObserver(() => {
    const next = snapshot();
    if (next === last) return;
    last = next;
    onChange(currentPreset());
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE, "class"] });
  return () => { observer.disconnect(); };
}
