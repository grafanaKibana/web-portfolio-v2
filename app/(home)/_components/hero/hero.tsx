import type { CSSProperties } from "react";
import {
  type LucideIcon,
  CalendarIcon,
  TelescopeIcon,
  MailIcon,
  ArrowBigDownDashIcon
} from "lucide-react";
import { home, profile } from "@/lib/content/portfolio/server";
import { buttonVariants } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { OpeningImages } from "@/components/opening-splash/opening-splash";
import { activeDitherPreset } from "@/lib/dither/dither.config";
import { clsx } from "clsx";
import { BookingLink } from "../booking-link/booking-link";
import { DescriptorRotation } from "./descriptor-rotation/descriptor-rotation";
import { HeroBackground } from "./hero-background";
import { HeroDither } from "./hero-dither/hero-dither";
import styles from "./hero.module.scss";
import { heroContrast, heroFadeStops, heroNoise } from "./hero-background.config";
import lightImage from "./hero-light.generated.webp";
import lightSmoothImage from "./hero-light-smooth.generated.webp";
import darkImage from "./hero-dark.generated.webp";
import darkSmoothImage from "./hero-dark-smooth.generated.webp";
import noiseImage from "./hero-noise.generated.webp";
import fadeImage from "./hero-fade.generated.webp";

/** Palette-derived colors are available before hydration and switch atomically with the theme. */
const heroColors = {
  "--hero-light-foreground": heroContrast.light.foreground,
  "--hero-light-content-foreground": heroContrast.light.contentForeground,
  "--hero-light-muted-foreground": heroContrast.light.mutedForeground,
  "--hero-light-surface": heroContrast.light.surface,
  "--hero-light-veil": heroContrast.light.veilOpacity,
  "--hero-dark-foreground": heroContrast.dark.foreground,
  "--hero-dark-content-foreground": heroContrast.dark.contentForeground,
  "--hero-dark-muted-foreground": heroContrast.dark.mutedForeground,
  "--hero-dark-surface": heroContrast.dark.surface,
  "--hero-dark-veil": heroContrast.dark.veilOpacity,
  "--hero-light-image": `url("${lightImage.src}")`,
  "--hero-dark-image": `url("${darkImage.src}")`,
  "--hero-light-compact-image": `url("${lightSmoothImage.src}")`,
  "--hero-dark-compact-image": `url("${darkSmoothImage.src}")`,
  "--hero-fade-gradient": `linear-gradient(${heroFadeStops.map(([position, opacity]) => `rgb(0 0 0 / ${opacity.toFixed(2)}) ${(position * 100).toFixed(0)}%`).join(", ")})`,
  "--hero-noise-image": `url("${noiseImage.src}")`,
  "--hero-fade-image": `url("${fadeImage.src}")`,
  "--hero-light-noise-opacity": heroNoise.light / 200,
  "--hero-dark-noise-opacity": heroNoise.dark / 200,
} as CSSProperties;

/** A dither overlay draws from the compact fields alone, so the full-size fields and their textures are fetched ahead only without one. */
const openingImages = activeDitherPreset
  ? { light: lightSmoothImage.src, dark: darkSmoothImage.src, shared: [] }
  : { light: lightImage.src, dark: darkImage.src, shared: [noiseImage.src, fadeImage.src] };

const [titleStart = "", titleEnd = ""] = home.hero.title.split(profile.name);

/** The headline opens on the name, then cycles each descriptor with its article. */
const titlePhrases = [
  profile.name,
  ...home.hero.descriptors.map(({ article, label }) => `${article} ${label}`),
];

const icons: Record<string, LucideIcon> = {
  booking: CalendarIcon,
  contact: MailIcon,
  download: ArrowBigDownDashIcon,
  experience: TelescopeIcon,
};

/**
 * Resolves one Home Hero icon key through the local allowlist.
 *
 * @param name - Local icon identifier.
 * @returns The matching decorative icon.
 * @throws When local markup requests an unsupported icon identifier.
 */
function Icon({ name }: { name: string }) {
  const Component = icons[name];
  if (!Component) throw new Error(`Unknown portfolio icon: ${name}`);
  return <Component aria-hidden="true" />;
}

/**
 * Renders the portfolio introduction and contact, booking, résumé, and experience actions.
 *
 * @returns The Home Hero section.
 */
export function HomeHero() {
  return (
    <section
      aria-labelledby="intro-heading"
      data-slot="hero"
      data-hero-light-foreground={heroContrast.light.foreground}
      data-hero-dark-foreground={heroContrast.dark.foreground}
      // Palette-derived CSS variables keep server rendering and theme changes in sync.
      // eslint-disable-next-line react/forbid-dom-props
      style={heroColors}
      className={clsx(styles.hero, "page-shell-gutter box-border flex w-full flex-col items-center justify-center pt-8 text-center")}
    >
      <OpeningImages sources={openingImages} />
      <div
        aria-hidden="true"
        data-hero-background="light"
        className={clsx(styles.background, styles.lightBackground)}
      />
      <div
        aria-hidden="true"
        data-hero-background="dark"
        className={clsx(styles.background, styles.darkBackground)}
      />
      <HeroBackground sources={{ light: lightImage.src, dark: darkImage.src, noise: noiseImage.src }} />
      <HeroDither sources={{ light: lightSmoothImage.src, dark: darkSmoothImage.src }} sourceWidth={lightImage.width} />
      <div data-page-motion-intro="immediate" className={clsx(styles.availability, "inline-flex items-center rounded-full bg-foreground/8 py-1.5 text-xs font-semibold")}>
        <span className="text-foreground">{home.hero.availability.status}</span>
        <span className="font-normal text-muted-foreground">
          {home.hero.availability.qualifier}
        </span>
      </div>
      <h1 data-page-motion-intro="immediate" id="intro-heading" className={clsx(styles.heading, "m-0 font-medium")}>
        <span className="sr-only">{home.hero.title}</span>
        <span aria-hidden="true">
          {titleStart.trimEnd()}{" "}
          <DescriptorRotation interval={home.hero.descriptorInterval} phrases={titlePhrases} />
          {titleEnd}
        </span>
      </h1>
      <p data-page-motion-intro="immediate" className={clsx(styles.lead, "m-0 text-content-foreground")}>
        {home.hero.lead}
      </p>
      <div data-page-motion-intro="immediate" className={clsx(styles.actions, "w-full")} data-slot="hero-actions">
        <a className={clsx(buttonVariants({ variant: "ghost" }), styles.jumpLink)} href="#contact">
          <Icon name="contact" />
          Get in touch
        </a>
        <ButtonGroup className={styles.primaryActions}>
          {home.contact.bookingUrl && (
            <BookingLink className={buttonVariants()} href={home.contact.bookingUrl} slot="button">
              <Icon name="booking" />
              Book a call
            </BookingLink>
          )}
          <a aria-label="Open résumé PDF" className={buttonVariants()} data-slot="button" href={home.hero.resumeHref}>
            <Icon name="download" />
            Résumé
            <span aria-hidden="true" className={styles.resumeFormat}>PDF</span>
          </a>
        </ButtonGroup>
        <a className={clsx(buttonVariants({ variant: "ghost" }), styles.jumpLink)} href="#experience">
          <Icon name="experience" />
          Experience
        </a>
      </div>
    </section>
  );
}
