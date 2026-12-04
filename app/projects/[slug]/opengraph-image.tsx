import { getProjectSlugs, loadProject } from "@/lib/content/projects/server";
import { socialImages } from "@/lib/seo/social-image/social-image";
import { socialImageSize } from "@/lib/seo/social-image/social-image.config";

/**
 * Describes the project's social card, using its title as the text alternative.
 * @param params - Route parameters containing the project slug.
 * @returns One card description, or none for an unknown project.
 */
export async function generateImageMetadata({ params }: { params: { slug: string } }) {
  const project = getProjectSlugs().includes(params.slug) ? await loadProject(params.slug) : undefined;
  return project ? [{ id: "card", alt: project.metadata.title, size: socialImageSize, contentType: "image/png" }] : [];
}

/**
 * Draws one project's social card from its validated metadata.
 * @param params - Promise containing the requested project slug.
 * @returns The project's card as a PNG response, or an empty 404 for an unknown project.
 */
export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const project = await loadProject((await params).slug);
  if (!project) return new Response(null, { status: 404 });

  return socialImages.render({ title: project.metadata.title, lead: project.metadata.description });
}
