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

// Only use a document for the credential it actually illustrates.
type TradeArt = { src: string; caption: string; kind: "credential" | "worksite" | "symbol" | "illustration" };

const tradeArt: Record<TradeFamilySlug, TradeArt> = {
  "hvac-refrigeration": {
    src: "/credentials/epa-608.webp",
    kind: "credential", caption: "EPA 608 Universal card example",
  },
  "electrical-low-voltage": {
    src: TRADE_WORKSITE_IMAGES["Electrical"]!.src,
    kind: "worksite", caption: "Commercial electrical panel",
  },
  "plumbing-pipefitting": {
    src: "/credentials/georgia-plumbing.webp",
    kind: "credential", caption: "Georgia plumbing license example",
  },
  "construction-carpentry": {
    src: TRADE_WORKSITE_IMAGES["Construction & Carpentry"]!.src,
    kind: "worksite", caption: "Residential framing tools",
  },
  "facilities-property-apartment-maintenance": {
    src: TRADE_WORKSITE_IMAGES["Facilities Maintenance"]!.src,
    kind: "worksite", caption: "Facilities maintenance equipment",
  },
  "welding-fabrication-machining": {
    src: TRADE_WORKSITE_IMAGES["Welding & Fabrication"]!.src,
    kind: "worksite", caption: "Steel fabrication in a welding shop",
  },
  "general-labor-trade-helpers": {
    src: TRADE_WORKSITE_IMAGES["General Labor / Trade Helper"]!.src,
    kind: "worksite", caption: "Work zone traffic control",
  },
  "commercial-driving-transportation": {
    src: "/credentials/cdl.webp",
    kind: "credential", caption: "Class A commercial license example",
  },
  "warehouse-logistics-material-handling": {
    src: "/credentials/forklift-th3-preview.webp",
    kind: "illustration", caption: "Forklift training card · AI-assisted example",
  },
  "industrial-warehouse-maintenance": {
    src: "/credentials/loto-th3-preview.webp",
    kind: "illustration", caption: "Lockout/Tagout training · AI-assisted example",
  },
  "landscaping-grounds-maintenance": {
    src: "/credentials/isa-arborist-th3-preview.webp",
    kind: "illustration", caption: "ISA Certified Arborist · AI-assisted example",
  },
  "roadwork-paving-concrete-heavy-equipment": {
    src: TRADE_WORKSITE_IMAGES["Roadwork, Paving, Concrete & Heavy Equipment"]!.src,
    kind: "worksite", caption: "Heavy equipment crane lift",
  },
  "roofing-exterior-trades": {
    src: "/credentials/osha-construction-th3-preview.webp",
    kind: "illustration", caption: "OSHA 10 Construction · AI-assisted example",
  },
  "automotive-diesel-fleet-maintenance": {
    src: "/credentials/ase-th3-preview.webp",
    kind: "illustration", caption: "ASE Master Technician · AI-assisted example",
  },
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
      <span className={styles.artStage} data-art={art.kind}>
        <span className={styles.artFrame}>
          <Image src={art.src} alt="" fill unoptimized={art.kind !== "worksite"} sizes="(max-width: 620px) 95vw, 380px" />
        </span>
        <span className={styles.artCaption}>{art.kind === "symbol" ? "Trade icon · " : ""}{art.caption}</span>
      </span>
      <span className={styles.credBadgeText} role="img" aria-label={`Key credential: ${record.name} (${kind}, ${requirement})`}>
        <span className={styles.credBadgeEyebrow}>Key credential · {kind}</span>
        <span className={styles.credBadgeName}>{key.badgeLabel}</span>
        <span className={styles.credBadgeReq}>{requirement}</span>
      </span>
    </span>
  );
}
