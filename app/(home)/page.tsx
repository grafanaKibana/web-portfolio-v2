import type { Metadata, ResolvingMetadata } from "next";

import { HomeAbout } from "@/app/(home)/_components/about/about";
import { HomeCodeActivity } from "@/app/(home)/_components/code-activity/code-activity";
import { HomeContact } from "@/app/(home)/_components/contact/contact";
import { HomeEducation } from "@/app/(home)/_components/education/education";
import { HomeExperience } from "@/app/(home)/_components/experience/experience";
import { HomeHero } from "@/app/(home)/_components/hero/hero";
import { HomeProjects } from "@/app/(home)/_components/projects/projects";
import { HomeSkills } from "@/app/(home)/_components/skills/skills";
import { HomeWriting } from "@/app/(home)/_components/writing/writing";

/** Refresh interval for server-rendered Home content, in seconds. */
export const revalidate = 300;

/**
 * Pins Home's canonical and sharing URL to the site root; the inherited relative URL resolves to /index when the host regenerates this page.
 *
 * @param _props - Unused route props.
 * @param parent - Resolved metadata containing inherited Open Graph defaults and the site card.
 * @returns Metadata overriding only the canonical and sharing URL.
 */
export async function generateMetadata(_props: PageProps<"/">, parent: ResolvingMetadata): Promise<Metadata> {
  return {
    alternates: { canonical: "/" },
    openGraph: { ...(await parent).openGraph, url: "/" },
  };
}

/**
 * Composes the ordered sections of the portfolio Home route.
 *
 * @returns The portfolio Home page.
 */
export default function Home() {
  return (
    <main id="main" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
      <HomeHero />
      <HomeAbout />
      <HomeExperience />
      <HomeEducation />
      <HomeSkills />
      <HomeProjects />
      <HomeCodeActivity />
      <HomeWriting />
      <HomeContact />
    </main>
  );
}
