import { socialImages } from "@/lib/seo/social-image/social-image";
import { socialImageSize } from "@/lib/seo/social-image/social-image.config";

import { metadata } from "./page";

/** Text alternative of the social card for the accessibility statement. */
export const alt = metadata.title;

/** Pixel size of the social card for the accessibility statement. */
export const size = socialImageSize;

/** Encoding of the social card for the accessibility statement. */
export const contentType = "image/png";

/**
 * Draws the social card for the accessibility statement from the page's own title and description.
 * @returns The card as a PNG response.
 */
export default function OpenGraphImage() {
  return socialImages.render({ title: metadata.title, lead: metadata.description });
}
