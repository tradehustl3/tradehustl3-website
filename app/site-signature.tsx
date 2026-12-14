import Link from "next/link";
import { BrandLockup } from "./brand-lockup";
import { SocialLinks } from "./footer-enhancements";

/** Keep route-specific help and legal links in the footer below this row. */
export function SiteSignature() {
  return (
    <div className="th3-signature">
      <div>
        <Link href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup size="sm" appearance="transparent" priority={false} />
        </Link>
        <SocialLinks />
      </div>
    </div>
  );
}
