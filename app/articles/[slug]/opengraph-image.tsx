import { getArticleSlugs, loadArticle } from "@/lib/content/articles/server";
import { profile } from "@/lib/content/portfolio/server";
import { getSiteOrigin } from "@/lib/seo/site-url";
import { socialImages } from "@/lib/seo/social-image/social-image";
import { socialImageSize } from "@/lib/seo/social-image/social-image.config";

const publishedDate = new Intl.DateTimeFormat("en", {
  dateStyle: "long",
  timeZone: "UTC",
});

/**
 * Describes the article's social card, using its title as the text alternative.
 * @param params - Route parameters containing the article slug.
 * @returns One card description, or none for an unknown article.
 */
export async function generateImageMetadata({ params }: { params: { slug: string } }) {
  const article = getArticleSlugs().includes(params.slug) ? await loadArticle(params.slug) : undefined;
  return article ? [{ id: "card", alt: article.metadata.title, size: socialImageSize, contentType: "image/png" }] : [];
}

/**
 * Draws one article's social card from its validated metadata.
 * @param params - Promise containing the requested article slug.
 * @returns The article's card as a PNG response, or an empty 404 for an unknown article.
 */
export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const article = await loadArticle((await params).slug);
  if (!article) return new Response(null, { status: 404 });

  const origin = getSiteOrigin();
  return socialImages.render({
    byline: profile.name,
    eyebrow: `${publishedDate.format(new Date(`${article.metadata.published}T00:00:00Z`))}, ${String(article.readingMinutes)} min read`,
    title: article.metadata.title,
    meta: article.metadata.tags?.join(", "),
    host: origin ? new URL(origin).host : undefined,
  });
}
