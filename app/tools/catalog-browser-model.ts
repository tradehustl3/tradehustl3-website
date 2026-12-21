/** Customer-facing catalog data; never includes internal approval notes. */
export const TOOL_GRADES = [
  { id: "g1", label: "G1 · Basic" },
  { id: "g2", label: "G2 · Routine trade" },
  { id: "g3", label: "G3 · Advanced / premium" },
] as const;
export type ToolGrade = (typeof TOOL_GRADES)[number]["id"];
export type CatalogProduct = {
  id: string; name: string; brand?: string; model?: string;
  purpose: string; whoFor: string; features: readonly string[]; href: string;
  placements: readonly { trade: string; tier: string }[];
  image?: { src: string; alt: string; width: number; height: number };
  grade?: ToolGrade;
};
export type CatalogFilters = { query: string; trade: string; stage: string; grade: string };
export function filterCatalog(products: readonly CatalogProduct[], filters: CatalogFilters): CatalogProduct[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return products.filter((product) =>
    (!query || [product.name, product.brand, product.model, product.purpose, product.whoFor].join(" ").toLocaleLowerCase().includes(query)) &&
    product.placements.some((placement) => (!filters.trade || placement.trade === filters.trade) && (!filters.stage || placement.tier === filters.stage)) &&
    (!filters.grade || (filters.grade === "pending" ? !product.grade : product.grade === filters.grade)),
  );
}
export function gradeLabel(grade?: ToolGrade): string {
  return TOOL_GRADES.find((entry) => entry.id === grade)?.label ?? "Grade under review";
}
