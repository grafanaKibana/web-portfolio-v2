import { profile } from "@/lib/content/portfolio/server";
import { getSiteOrigin } from "@/lib/seo/site-url";
import { socialImages } from "@/lib/seo/social-image/social-image";
import { socialImageSize } from "@/lib/seo/social-image/social-image.config";

/** Text alternative of the site's social card. */
export const alt = `${profile.name}. ${profile.headline}`;

/** Pixel size of the site's social card. */
export const size = socialImageSize;

/** Encoding of the site's social card. */
export const contentType = "image/png";

/**
 * Draws the social card shared by every route without its own.
 * @returns The site's card as a PNG response.
 */
export default function OpenGraphImage() {
  const origin = getSiteOrigin();
  return socialImages.render({
    title: profile.name,
    lead: profile.headline,
    host: origin ? new URL(origin).host : undefined,
  });
}
