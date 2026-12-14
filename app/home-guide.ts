import manifest from "./home-product-photos.json";
// Specific homepage selections requested by the owner. The manifest documents sources, not third-party licensing.
const photos: Record<
  string,
  (typeof manifest)[keyof typeof manifest] | undefined
> = manifest;
import {
  AMAZON_DISCLOSURE,
  amazonProductUrl,
  approvedPicks,
  picksFor,
  toolStorePath,
  TOOL_STORE_TRADES,
  TOOL_TIERS,
} from "./tools/tool-catalog";
export function homeGuide() {
  const selected = approvedPicks().map((p) => {
    const photo = photos[p.asin];
    return {
      ...p,
      image:
        p.image?.publicationApprovedOn && p.image.permissionSource
          ? p.image
          : photo
            ? { ...photo, alt: p.name }
            : undefined,
    };
  });
  return {
    disclosure: AMAZON_DISCLOSURE,
    tiers: TOOL_TIERS,
    trades: TOOL_STORE_TRADES.map(
      ({ slug, name, intro, focus, description, checklist }) => ({
        slug,
        name,
        intro,
        focus,
        description,
        checklist,
        path: toolStorePath(slug),
        stages: TOOL_TIERS.map((t) =>
          picksFor(slug, t.id, selected).flatMap(
            ({ image, asin, id, name, model, features }) =>
              image
                ? [
                    {
                      id,
                      name,
                      model,
                      features: features?.slice(0, 2).join(" · "),
                      href: amazonProductUrl(asin, "homepage"),
                      image: {
                        src: image.src,
                        alt: name,
                        width: image.width,
                        height: image.height,
                      },
                    },
                  ]
                : [],
          ),
        ),
      }),
    ),
  };
}
export type HomeGuide = ReturnType<typeof homeGuide>;
