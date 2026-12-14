import Link from "next/link";
import { ToolSilhouette } from "./tool-silhouettes";
import { isToolStoreLive, liveTrades, toolStorePath } from "./tools/tool-catalog";
import styles from "./home-tool-store.module.css";

/**
 * Small "Gear up" entry point to the tool lists, placed after the Resume
 * Builder section. Renders nothing until at least one trade list is live, so
 * the homepage never links to an empty store and the book stays the lead offer.
 */
export function HomeToolStore() {
  if (!isToolStoreLive()) return null;
  return (
    <section data-th3-card="" className={styles.card} aria-labelledby="home-tools-title">
      <ToolSilhouette name="wrench" size={44} className={styles.art} />
      <div>
        <p className={styles.kicker}>ENTER • EARN • ELEVATE</p>
        <h2 id="home-tools-title">Gear up for your trade</h2>
        <p>Tool lists picked by a working tech, sorted by career stage.</p>
      </div>
      <div className={styles.links}>
        {liveTrades().map((trade) => (
          <Link key={trade.slug} href={toolStorePath(trade.slug)} data-analytics-event="cta_click" data-location="homepage_tools" data-item={`tools_${trade.slug}`}>
            {trade.name} tools <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
