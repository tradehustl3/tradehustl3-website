import Link from "next/link";
import { BrandLockup } from "./brand-lockup";
import { HomeNavigation } from "./home-navigation";
import fi from "./home-first-impression.module.css";

/**
 * The homepage header, shared so every page that uses it looks and works the
 * same: logo, the five colored shortcuts and the "Free book sample" button.
 * Off the homepage the logo goes home and in-page shortcuts point back at it.
 */
export function SiteHeader({
  onHome = false,
  campaign = false,
  current,
}: {
  onHome?: boolean;
  campaign?: boolean;
  /** href of the shortcut for the section this page belongs to, e.g. "/resources". */
  current?: string;
}) {
  return (
    <header data-th3-bar="" className={fi.header}>
      <div className={fi.headerInner}>
        <Link className={fi.brand} href={onHome ? "#top" : "/"} aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <HomeNavigation campaign={campaign} onHome={onHome} current={current} />
      </div>
    </header>
  );
}
