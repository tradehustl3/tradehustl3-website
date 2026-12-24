import manifest from "./home-product-photos.json";
// Specific homepage selections requested by the owner. The manifest documents
// where each photo came from; a source is not a licence. Only entries with a
// recorded `permission` (who granted website use, and when) may be published.
type ManifestPhoto = {
  src: string;
  width: number;
  height: number;
  source: string;
  permission?: string;
};
const photos: Record<string, ManifestPhoto | undefined> = manifest;

/** A manifest photo the homepage may publish: it must carry a written-permission record. */
export function clearedManifestPhoto(asin: string): ManifestPhoto | undefined {
  const photo = photos[asin];
  return photo?.permission?.trim() ? photo : undefined;
}
import {
  AMAZON_DISCLOSURE,
  amazonProductUrl,
  homepageApprovedPicks,
  picksFor,
  toolStorePath,
  TOOL_STORE_TRADES,
  TOOL_TIERS,
} from "./tools/tool-catalog";
export function homeGuide() {
  const selected = homepageApprovedPicks().map((p) => {
    const photo = clearedManifestPhoto(p.asin);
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
