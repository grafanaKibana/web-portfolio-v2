/** Pixel size shared by every social card, at the 1.91:1 ratio link previews crop to. */
export const socialImageSize = { width: 1200, height: 630 };

/** Card inks over the dark field: the page surface and three text roles. */
export const socialImageColors = {
  page: "#0a0a0a",
  foreground: "#ffffff",
  content: "#d4d4d4",
  muted: "#a3a3a3",
};

/** Mark grid of the generated card field; whole cells divide both the card and the painted field evenly. */
export const socialField = {
  columns: 240,
  rows: 126,
  cell: 5,
  page: socialImageColors.page,
  /**
   * Thins the marks into the page color toward the lower left, where a card sets its text.
   * @param x - Horizontal position in the unit interval.
   * @param y - Vertical position in the unit interval.
   * @returns Share of the page color in the unit interval.
   */
  fade: (x: number, y: number) => {
    const reach = Math.min(Math.max((y * 1.25 - x * 0.35 - 0.1) / 0.8, 0), 1);
    return reach * reach * (3 - 2 * reach);
  },
};
