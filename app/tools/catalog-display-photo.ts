import { approvedPicks, clearedProductPhoto, TOOL_PICKS, type ToolPick } from "./tool-catalog";
import archivedPhotos from "../home-product-photos.json";
import authorizations from "./tool-photo-authorizations.json";

type AuthorizedRecord = { src: string; width: number; height: number; sha256: string };
const authorized = authorizations.assets as Record<string, AuthorizedRecord | undefined>;

/** Identity check is independent of photo-use permission. This original file
 * visibly shows the Fiskars P90 (1001530), not the selected 91095935J.
 * Retain the original record and hash for audit; do not serve it as that pick. */
export function catalogPhotoHoldReason(pick: ToolPick): string | undefined {
  return pick.asin === "B00002N66H" ? "Exact model photo pending" : undefined;
}

/** Owner-approved records with archived authorization can appear as
 * informational products. Neither this nor a photo clearance implies verified
 * quality, availability, a school-required kit, or a live affiliate offer. */
export function catalogSelectedPicks(picks: readonly ToolPick[] = TOOL_PICKS): ToolPick[] {
  return approvedPicks(picks).filter((pick) => Boolean(authorized[pick.asin]));
}

type CatalogPhoto = Pick<NonNullable<ToolPick["image"]>, "src" | "alt" | "width" | "height"> & { status: "cleared" | "candidate" };

/**
 * Public product cards use only cleared photos. The owner can opt into
 * inspection of the already archived photo candidates on a local review
 * server. Never enable the candidate flag on a deployed/public/CI preview:
 * the repo's visual-review branches are public. No rights or model clearance
 * is inferred from this private visual review.
 */
export function catalogDisplayPhoto(pick: ToolPick, review = false, localPhotoReview = process.env.NODE_ENV !== "production" && process.env.TH3_TOOL_LOCAL_PHOTO_REVIEW === "1"): CatalogPhoto | undefined {
  if (!pick.approvedOn || catalogPhotoHoldReason(pick)) return undefined;
  const record = authorized[pick.asin];
  const cleared = clearedProductPhoto(pick);
  if (cleared && record && cleared.src === record.src && cleared.width === record.width
      && cleared.height === record.height && /^[a-f0-9]{64}$/.test(record.sha256)) {
    return { ...cleared, status: "cleared" };
  }
  if (!review || !localPhotoReview) return undefined;
  const archived = (archivedPhotos as Record<string, { src: string; width: number; height: number; source: string }>)[pick.asin];
  if (!archived || !archived.src.startsWith("/home-products/") || !archived.source || archived.width <= 0 || archived.height <= 0) return undefined;
  return { src: archived.src, alt: `${pick.name} (photo candidate for model review)`, width: archived.width, height: archived.height, status: "candidate" };
}
