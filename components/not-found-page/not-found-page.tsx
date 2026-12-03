import Link from "next/link";
import { NotFoundNumerals } from "./not-found-numerals";

interface NotFoundPageProps {
  title: string;
  description?: string;
  link?: { href: string; label: string };
}

/**
 * Renders the shared not-found layout with route-specific copy and return navigation.
 *
 * @param title - Heading for the missing page.
 * @param description - Optional explanation shown below the heading.
 * @param link - Optional return link destination and text.
 * @returns The not-found page, centered in the space above the footer.
 */
export function NotFoundPage({ title, description, link }: NotFoundPageProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="page-shell-gutter flex w-full flex-1 flex-col items-center justify-center py-12 text-center focus:outline-none lg:py-20"
    >
      <NotFoundNumerals />
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      {description ? <p className="mt-5 leading-7 text-content-foreground">{description}</p> : null}
      {link ? (
        <Link
          className="mt-8 inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          href={link.href}
        >
          {link.label}
        </Link>
      ) : null}
    </main>
  );
}
