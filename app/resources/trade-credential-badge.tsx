import Image from "next/image";
import { TRADE_WORKSITE_IMAGES } from "../resume-builder/trade-worksite-images";
import {
  CREDENTIAL_KIND_LABELS,
  CREDENTIAL_REQUIREMENT_LABELS,
  TRADE_KEY_CREDENTIALS,
  credentialBySlug,
  type TradeFamilySlug,
} from "./credential-library";
import styles from "./resources.module.css";

// Captions identify the artwork separately from the key credential below it.
type TradeArt = { src: string; caption: string; worksite?: boolean };

const tradeArt: Record<TradeFamilySlug, TradeArt> = {
  "hvac-refrigeration": { src: "/credentials/epa-608.webp", caption: "EPA 608 Universal example" },
  "electrical-low-voltage": {
    src: TRADE_WORKSITE_IMAGES.Electrical!.src, caption: "Commercial electrical work", worksite: true,
  },
  "plumbing-pipefitting": { src: "/credentials/georgia-plumbing.webp", caption: "Georgia plumbing license example" },
  "construction-carpentry": {
    src: TRADE_WORKSITE_IMAGES["Construction & Carpentry"]!.src, caption: "Residential framing", worksite: true,
  },
  "facilities-property-apartment-maintenance": { src: "/credentials/cpo.webp", caption: "Pool service · CPO example" },
  "welding-fabrication-machining": { src: "/credentials/aws-membership.webp", caption: "AWS membership only" },
  "general-labor-trade-helpers": { src: "/credentials/cdl.webp", caption: "Driving roles · CDL example" },
  "commercial-driving-transportation": { src: "/credentials/cdl.webp", caption: "Class A CDL example" },
  "warehouse-logistics-material-handling": { src: "/credentials/twic.webp", caption: "Port access · TWIC example" },
  "industrial-warehouse-maintenance": { src: "/credentials/epa-608.webp", caption: "Refrigeration · EPA 608 example" },
  "landscaping-grounds-maintenance": { src: "/credentials/cdl.webp", caption: "Heavy hauling · CDL example" },
  "roadwork-paving-concrete-heavy-equipment": { src: "/credentials/cdl.webp", caption: "Class A CDL example" },
  "roofing-exterior-trades": {
    src: TRADE_WORKSITE_IMAGES["Roadwork, Paving, Concrete & Heavy Equipment"]!.src,
    caption: "Rooftop equipment lift", worksite: true,
  },
  "automotive-diesel-fleet-maintenance": { src: "/credentials/cdl.webp", caption: "Fleet driving · CDL example" },
};

export function TradeCredentialBadge({ tradeSlug }: { tradeSlug: TradeFamilySlug }) {
  const key = TRADE_KEY_CREDENTIALS[tradeSlug];
  const record = credentialBySlug(key.credentialSlug);
  if (!record) return null;

  const art = tradeArt[tradeSlug];
  const kind = CREDENTIAL_KIND_LABELS[record.kind];
  const requirement = CREDENTIAL_REQUIREMENT_LABELS[record.requirement];

  return (
    <span className={styles.credBadge}>
      <span className={styles.artStage} data-worksite={art.worksite}>
        <Image src={art.src} alt="" fill unoptimized={!art.worksite} sizes="(max-width: 620px) 95vw, 380px" />
        <span>{art.caption}</span>
      </span>
      <span className={styles.credBadgeText} role="img" aria-label={`Key credential: ${record.name} (${kind}, ${requirement})`}>
        <span className={styles.credBadgeEyebrow}>Key credential · {kind}</span>
        <span className={styles.credBadgeName}>{key.badgeLabel}</span>
        <span className={styles.credBadgeReq}>{requirement}</span>
      </span>
    </span>
  );
}
