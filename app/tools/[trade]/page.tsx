import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TOOL_STORE_TRADES } from "../tool-catalog";
import { ToolStoreTradePage, toolStoreTradeMetadata } from "../tool-store";

type PageProps = { params: Promise<{ trade: string }> };
function findTrade(slug: string) {
  const trade = TOOL_STORE_TRADES.find((entry) => entry.slug === slug);
  if (!trade) notFound();
  return trade;
}
export function generateStaticParams() {
  return TOOL_STORE_TRADES.filter((trade) => !["hvac", "facilities-maintenance"].includes(trade.slug)).map((trade) => ({ trade: trade.slug }));
}
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return toolStoreTradeMetadata(findTrade((await params).trade).slug);
}
export default async function TradeToolsPage({ params }: PageProps) {
  return <ToolStoreTradePage slug={findTrade((await params).trade).slug} />;
}
