"use client";

import { useState } from "react";
import Image from "next/image";
import { filterCatalog, gradeLabel, TOOL_GRADES, type CatalogProduct, type CatalogFilters } from "./catalog-browser-model";
import styles from "./catalog-browser.module.css";

type Props = {
  products: readonly CatalogProduct[];
  trades: readonly { slug: string; name: string }[];
  stages: readonly { id: string; label: string; question: string }[];
};
const EMPTY_FILTERS: CatalogFilters = { query: "", trade: "", stage: "", grade: "" };

export function CatalogBrowser({ products, trades, stages }: Props) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [notice, setNotice] = useState("");
  const filtered = filterCatalog(products, filters);
  const comparison = products.filter((product) => selected.includes(product.id));
  function update(key: keyof CatalogFilters, value: string) { setFilters((current) => ({ ...current, [key]: value })); }
  function toggle(id: string) {
    if (selected.includes(id)) { setSelected(selected.filter((value) => value !== id)); setNotice(""); return; }
    if (selected.length >= 3) { setNotice("Compare up to three tools. Remove one to add another."); return; }
    setSelected([...selected, id]); setNotice("");
  }
  function stageLabels(product: CatalogProduct, scopeTrade = filters.trade) {
    return stages.filter((stage) => product.placements.some((placement) => placement.tier === stage.id && (!scopeTrade || placement.trade === scopeTrade))).map((stage) => stage.label).join(" • ");
  }
  function tradeLabels(product: CatalogProduct) {
    return trades.filter((trade) => product.placements.some((placement) => placement.trade === trade.slug)).map((trade) => trade.name).join(" · ");
  }
  return <div className={styles.browser}>
    <p className={styles.guidance}>Start with your school’s tool list. Check what you already own and what your program provides before choosing an upgrade.</p>
    <div className={styles.stageGuide} aria-label="Career-stage comparison">
      <div><strong>ENTER</strong><span>Starter essentials</span><p>Build a foundation for the tasks you’re learning.</p></div>
      <div><strong>EARN</strong><span>Intermediate capability</span><p>Add tools for the work you’re trained to take on.</p></div>
      <div><strong>ELEVATE</strong><span>Advanced options</span><p>Invest in specialist equipment when the work calls for it.</p></div>
    </div>
    <p className={styles.gradeNote}>Career stage and tool grade are different. G1 basic, G2 routine trade and G3 advanced/premium describe editorial tool categories, not safety certifications or a required buying order. Unreviewed grades remain unassigned.</p>
    <div className={styles.filters}>
      <label className={styles.search}>Search tools<input type="search" placeholder="Tool, brand, model or task" value={filters.query} onChange={(event) => update("query", event.target.value)} /></label>
      <label>Trade<select value={filters.trade} onChange={(event) => update("trade", event.target.value)}><option value="">All trades</option>{trades.map((trade) => <option key={trade.slug} value={trade.slug}>{trade.name}</option>)}</select></label>
      <label>Career stage<select value={filters.stage} onChange={(event) => update("stage", event.target.value)}><option value="">All stages</option>{stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></label>
      <label>Tool grade<select value={filters.grade} onChange={(event) => update("grade", event.target.value)}><option value="">All grades</option>{TOOL_GRADES.map((grade) => <option key={grade.id} value={grade.id}>{grade.label}</option>)}<option value="pending">Under review</option></select></label>
      <button className={styles.secondary} onClick={() => setFilters(EMPTY_FILTERS)}>Reset filters</button>
    </div>
    <p className={styles.result} role="status">{filtered.length} {filtered.length === 1 ? "tool" : "tools"} match your selection</p>
    <div className={styles.grid}>{filtered.map((product) => <article data-th3-card="" className={styles.card} key={product.id} data-product-id={product.id}>
      {product.image && <div className={styles.photo}><Image src={product.image.src} alt={product.image.alt} width={product.image.width} height={product.image.height} sizes="(max-width: 760px) 90vw, (max-width: 1100px) 45vw, 360px" /></div>}
      <div className={styles.copy}>
        <p className={styles.model}>{[product.brand, product.model].filter(Boolean).join(" / ")}</p><h3>{product.name}</h3>
        <div className={styles.tags}><span>{stageLabels(product)}</span><span>{gradeLabel(product.grade)}</span></div>
        <p className={styles.trade}>{tradeLabels(product)}</p>
        <h4>What it’s for</h4><p>{product.purpose}</p><h4>Who it’s for</h4><p>{product.whoFor}</p>
        <ul className={styles.features}>{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <label className={styles.compareChoice}><input type="checkbox" checked={selected.includes(product.id)} onChange={() => toggle(product.id)} />Compare {product.model || product.name}</label>
        <a data-th3-action="" className={styles.primary} href={product.href} target="_blank" rel="sponsored nofollow noopener noreferrer" data-analytics-event="cta_click" data-location="tools_hub_catalog" data-item={product.id} data-destination="amazon">Check price on Amazon</a><p className={styles.paid}>Paid link · Retailer handles checkout and delivery</p>
      </div>
    </article>)}</div>
    {filtered.length === 0 && <div className={styles.empty}><h3>{products.length ? "No tools match these filters." : "Start with the free tool guides."}</h3><p>{products.length ? "Try another stage, grade or trade. You can also explore the trade guides below." : "Product cards will appear here as their publication checks are completed. Explore the trade checklists below to plan your kit now."}</p><a href="#trades">Explore the trade guides</a></div>}
    <div className={styles.compareBar}><span>{selected.length} of 3 tools selected</span><button className={styles.primary} disabled={selected.length < 2} onClick={() => setComparing(true)}>Compare selected tools</button><button className={styles.secondary} disabled={!selected.length} onClick={() => { setSelected([]); setComparing(false); setNotice(""); }}>Clear selection</button></div>
    <p className={styles.notice} role="status">{notice}</p>
    {comparing && comparison.length >= 2 && <section className={styles.comparison} aria-labelledby="tool-comparison-title"><h3 id="tool-comparison-title">Compare before you invest.</h3><p>Compare the task, required training and school list. Tools with different purposes are not substitutes for each other.</p><button className={styles.secondary} onClick={() => setComparing(false)}>Close comparison</button><div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Selected tool comparison"><table><caption>Selected tool purposes, audiences, stages and grades</caption><thead><tr><th scope="col">Consideration</th>{comparison.map((product) => <th scope="col" key={product.id}>{product.name}</th>)}</tr></thead><tbody>
      <tr><th scope="row">Career stage</th>{comparison.map((product) => <td key={product.id}>{stageLabels(product, "")}</td>)}</tr>
      <tr><th scope="row">Tool grade</th>{comparison.map((product) => <td key={product.id}>{gradeLabel(product.grade)}</td>)}</tr>
      <tr><th scope="row">What it’s for</th>{comparison.map((product) => <td key={product.id}>{product.purpose}</td>)}</tr>
      <tr><th scope="row">Who it’s for</th>{comparison.map((product) => <td key={product.id}>{product.whoFor}</td>)}</tr>
      <tr><th scope="row">Trade</th>{comparison.map((product) => <td key={product.id}>{tradeLabels(product)}</td>)}</tr>
      <tr><th scope="row">Retailer</th>{comparison.map((product) => <td key={product.id}><a href={product.href} target="_blank" rel="sponsored nofollow noopener noreferrer" data-analytics-event="cta_click" data-location="tools_hub_comparison" data-item={product.id} data-destination="amazon">Check price on Amazon</a><p>Paid link</p></td>)}</tr>
    </tbody></table></div></section>}
  </div>;
}
