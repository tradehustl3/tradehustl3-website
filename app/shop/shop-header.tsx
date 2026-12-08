import Link from "next/link";
import { BrandLockup } from "../brand-lockup";
import styles from "./shop.module.css";

export function ShopHeader({ current }: { current: "shop" | "tools" }) {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" aria-label="TRADE HUSTL3 home"><BrandLockup size="sm" appearance="transparent" /></Link>
        <nav aria-label="Store and tools navigation">
          <Link href="/book">The Book</Link>
          <Link href="/shop" aria-current={current === "shop" ? "page" : undefined}>Shop</Link>
          <Link href="/tools" aria-current={current === "tools" ? "page" : undefined}>Tools</Link>
          <Link href="/resume-builder/start">Resume Builder</Link>
        </nav>
      </div>
    </header>
  );
}
