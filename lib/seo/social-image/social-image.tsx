/* eslint-disable react/forbid-dom-props, @next/next/no-img-element -- The image renderer has no stylesheet or image pipeline; it draws plain elements with inline styles. */
import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

import { profile } from "../../content/portfolio/server";
import { getSiteOrigin } from "../site-url";
import { socialImageColors, socialImageSize } from "./social-image.config";

/** Text one social card sets over the shared field. */
export interface SocialCard {
  /** Largest line of the card. */
  title: string;
  /** Monospace line above the title. */
  eyebrow?: string | undefined;
  /** Sentence under the title, cut after three lines. */
  lead?: string | undefined;
}

/** Identity every card carries around its own text. */
export interface SocialIdentity {
  /** Name set beside the mark, left out on a card whose title is already the name. */
  byline?: string | undefined;
  /** Site host set opposite the mark. */
  host?: string | undefined;
}

/** Title sizes by length, so short names read large; the title is cut after four lines at any size. */
const titleSizes = [
  [24, 112],
  [48, 76],
  [80, 64],
] as const;

/**
 * Picks the title size for a card.
 * @param title - Title text.
 * @returns Font size in pixels.
 */
function resolveTitleSize(title: string): number {
  return titleSizes.find(([length]) => title.length <= length)?.[1] ?? 52;
}

/** Renders social cards over the generated dither field in the site's typefaces. */
export class SocialImageRenderer {
  private assets: ReturnType<SocialImageRenderer["load"]> | undefined;

  /**
   * Gives the renderer its identity and the repository that holds its field, mark, and fonts.
   * @param identity - Name and host shared by every card.
   * @param root - Repository root directory.
   */
  constructor(private readonly identity: SocialIdentity, private readonly root = process.cwd()) {}

  /**
   * Reads the field, the mark, and the font files once.
   * @returns Image data URIs and font bytes.
   */
  private async load() {
    const directory = join(this.root, "lib", "seo", "social-image");
    const [field, mark, medium, semibold, mono] = await Promise.all([
      readFile(join(directory, "social-field.generated.png")),
      readFile(join(this.root, "public", "brand", "mark.svg"), "utf8"),
      readFile(join(directory, "fonts", "Barlow-Medium.ttf")),
      readFile(join(directory, "fonts", "Barlow-SemiBold.ttf")),
      readFile(join(directory, "fonts", "GeistMono-Regular.otf")),
    ]);
    return {
      field: `data:image/png;base64,${field.toString("base64")}`,
      mark: `data:image/svg+xml;base64,${Buffer.from(mark.replace("currentColor", socialImageColors.foreground)).toString("base64")}`,
      fonts: [
        { name: "Barlow", data: medium, weight: 500, style: "normal" },
        { name: "Barlow", data: semibold, weight: 600, style: "normal" },
        { name: "Geist Mono", data: mono, weight: 400, style: "normal" },
      ] as const,
    };
  }

  /**
   * Draws one card.
   * @param card - Text to set over the field.
   * @returns A PNG response at the shared social card size.
   */
  async render(card: SocialCard): Promise<ImageResponse> {
    const { field, mark, fonts } = await (this.assets ??= this.load());
    const { width, height } = socialImageSize;
    const mono = { fontFamily: "Geist Mono", fontSize: 24, color: socialImageColors.muted };
    const { byline, host } = this.identity;

    return new ImageResponse(
      (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width, height, padding: "64px 72px", backgroundColor: socialImageColors.page, color: socialImageColors.foreground, fontFamily: "Barlow" }}>
          <img src={field} alt="" width={width} height={height} style={{ position: "absolute", top: 0, left: 0 }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <img src={mark} alt="" width={48} height={42} />
              {byline && byline !== card.title ? <div style={{ fontSize: 30, fontWeight: 500 }}>{byline}</div> : null}
            </div>
            {host ? <div style={mono}>{host}</div> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {card.eyebrow ? <div style={{ ...mono, marginBottom: 20 }}>{card.eyebrow}</div> : null}
            <div style={{ fontSize: resolveTitleSize(card.title), fontWeight: 600, lineHeight: 1.12, letterSpacing: "-0.025em", display: "block", lineClamp: 4 }}>{card.title}</div>
            {card.lead ? <div style={{ marginTop: 20, fontSize: 36, fontWeight: 500, lineHeight: 1.3, color: socialImageColors.content, display: "block", lineClamp: 3 }}>{card.lead}</div> : null}
          </div>
        </div>
      ),
      { ...socialImageSize, fonts: [...fonts] },
    );
  }
}

const origin = getSiteOrigin();

/** Shared renderer for every route's social card, carrying the portfolio's name and deployment host. */
export const socialImages = new SocialImageRenderer({ byline: profile.name, host: origin ? new URL(origin).host : undefined });
