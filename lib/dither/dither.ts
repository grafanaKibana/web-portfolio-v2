/**
 * Returns the ordered-dither threshold for one cell of a recursive Bayer matrix, matching the hero shader's `bayer`.
 * @param x - Cell column; any integer.
 * @param y - Cell row; any integer.
 * @param order - Matrix side as a power of two.
 * @returns A threshold strictly between 0 and 1, unique within one matrix tile.
 */
export function bayerThreshold(x: number, y: number, order: 4 | 8) {
  const levels = Math.log2(order);
  const xx = (x ^ y) & (order - 1);
  const yy = y & (order - 1);
  let value = 0;
  for (let bit = 0; bit < levels; bit += 1) value = (value << 2) | (((xx >> bit) & 1) << 1) | ((yy >> bit) & 1);
  return (value + 0.5) / (order * order);
}

/**
 * Deterministic per-cell noise in the unit interval.
 * @param x - Cell column.
 * @param y - Cell row.
 * @returns A repeatable pseudorandom value.
 */
export function cellNoise(x: number, y: number) {
  let hash = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/**
 * Calls back when the document switches between light and dark, ignoring unrelated root class changes such as smooth-scroll state.
 * @param onChange - Receives whether the dark theme now applies.
 * @returns A function that stops observing.
 */
export function observeDarkTheme(onChange: (dark: boolean) => void) {
  let dark = document.documentElement.classList.contains("dark");
  const observer = new MutationObserver(() => {
    const next = document.documentElement.classList.contains("dark");
    if (next === dark) return;
    dark = next;
    onChange(dark);
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => { observer.disconnect(); };
}
