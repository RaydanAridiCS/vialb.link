import { composeCardSvg, type CardDesign } from "@/lib/social-card";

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
