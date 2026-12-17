import { composeCardSvg, type CardDesign } from "@/lib/social-card";
import { hostOf } from "@/lib/typed-url";
import type { DestinationPreviewDto } from "@/server/services/link-preview.service";

/** Why a link never says what is behind it. */
export type Discretion = "password" | "warning" | null;

/** The picture a shared link shows, as far as the form decides it: the designed card, or a picture that is online. */
export function sharePicture(
  values: { cardDesign: CardDesign | null; ogImageUrl: string },
  siteHost: string,
): string | null {
  const { cardDesign, ogImageUrl } = values;
  if (cardDesign) {
    const svg = composeCardSvg(
      { ...cardDesign, headline: cardDesign.headline.trim() || "Your headline" },
      siteHost,
    );
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return ogImageUrl.startsWith("https://") ? ogImageUrl : null;
}

export interface SharedLook {
  title: string;
  description: string;
  /** `null` when the link gets the automatic card, drawn from `card`. */
  imageUrl: string | null;
  card: { title: string; note: string | null; address: string };
}

/**
 * How a link will look when it is shared, from what is in the form and what its page says about itself. Follows the
 * same order as the server (src/server/lib/share-text.ts).
 */
export function sharedLook(input: {
  values: {
    destinationUrl: string;
    title: string;
    ogTitle: string;
    ogDescription: string;
    ogImageUrl: string;
    cardDesign: CardDesign | null;
  };
  destination: DestinationPreviewDto | null;
  discretion: Discretion;
  siteHost: string;
  code: string;
}): SharedLook {
  const { values, discretion, siteHost, code } = input;
  const destination = discretion ? null : input.destination;
  const host = URL.canParse(values.destinationUrl) ? hostOf(values.destinationUrl) : "";
  const title =
    values.ogTitle.trim() ||
    values.title.trim() ||
    destination?.title ||
    (discretion === "password" ? "Password-protected link" : host) ||
    "Your page title";
  return {
    title,
    description: values.ogDescription.trim() || destination?.description || "",
    imageUrl: sharePicture(values, siteHost) ?? destination?.imageUrl ?? null,
    card: {
      title,
      note: !discretion && host && host !== title ? host : null,
      address: `${siteHost}/${code}`,
    },
  };
}
