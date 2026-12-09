import type { Metadata } from "next";
import { ToolStoreTradePage, toolStoreTradeMetadata } from "../tool-store";

export const metadata: Metadata = toolStoreTradeMetadata("hvac");

export default function HvacToolsPage() {
  return <ToolStoreTradePage slug="hvac" />;
}
