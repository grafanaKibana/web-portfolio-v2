import { profile } from "@/lib/content/portfolio/server";
import { socialImages } from "@/lib/seo/social-image/social-image";
import { socialImageSize } from "@/lib/seo/social-image/social-image.config";

/** Text alternative of the site's social card. */
export const alt = `${profile.name}. ${profile.headline}`;

/** Pixel size of the site's social card. */
export const size = socialImageSize;

/** Encoding of the site's social card. */
export const contentType = "image/png";

/**
 * Draws the site's social card, which not-found pages also inherit.
 * @returns The site's card as a PNG response.
 */
export default function OpenGraphImage() {
  return socialImages.render({ title: profile.name, lead: profile.headline });
}
