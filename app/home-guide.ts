import {
  AMAZON_DISCLOSURE,
  clearedProductPhoto,
  publishablePicks,
  verifiedAffiliateUrl,
  picksFor,
  toolStorePath,
  TOOL_STORE_TRADES,
  TOOL_TIERS,
} from "./tools/tool-catalog";

export function homeGuide() {
  // Historical home-product-photos.json is retained for provenance, not a rights grant.
  const selected = publishablePicks();
  return {
    disclosure: AMAZON_DISCLOSURE,
    tiers: TOOL_TIERS,
    trades: TOOL_STORE_TRADES.map(
      ({ slug, name, intro, focus, description, checklist }) => ({
        slug, name, intro, focus, description, checklist,
        path: toolStorePath(slug),
        stages: TOOL_TIERS.map((t) =>
          picksFor(slug, t.id, selected).flatMap((pick) => {
            const photo = clearedProductPhoto(pick);
            const href = verifiedAffiliateUrl(pick, "homepage");
            if (!photo || !href) return [];
            return [{
              id: pick.id, name: pick.name, model: pick.model,
              features: pick.features?.slice(0, 2).join(" · "),
              href, image: { src: photo.src, alt: photo.alt, width: photo.width, height: photo.height },
            }];
          }),
        ),
      }),
    ),
  };
}
export type HomeGuide = ReturnType<typeof homeGuide>;
