import { clearedProductPhoto, type ToolPick } from "./tool-catalog";
import archivedPhotos from "../home-product-photos.json";

type CatalogPhoto = Pick<NonNullable<ToolPick["image"]>, "src" | "alt" | "width" | "height"> & { status: "cleared" | "candidate" };

/**
 * Public product cards use only cleared photos. The owner can opt into
 * inspection of the already archived photo candidates on a local review
 * server. Never enable the candidate flag on a deployed/public/CI preview:
 * the repo's visual-review branches are public. No rights or model clearance
 * is inferred from this private visual review.
 */
export function catalogDisplayPhoto(pick: ToolPick, review = false, localPhotoReview = process.env.NODE_ENV !== "production" && process.env.TH3_TOOL_LOCAL_PHOTO_REVIEW === "1"): CatalogPhoto | undefined {
  const cleared = clearedProductPhoto(pick);
  if (cleared) return { ...cleared, status: "cleared" };
  if (!review || !localPhotoReview) return undefined;
  const archived = (archivedPhotos as Record<string, { src: string; width: number; height: number; source: string }>)[pick.asin];
  if (!archived || !archived.src.startsWith("/home-products/") || !archived.source || archived.width <= 0 || archived.height <= 0) return undefined;
  return { src: archived.src, alt: `${pick.name} (photo candidate for model review)`, width: archived.width, height: archived.height, status: "candidate" };
}
