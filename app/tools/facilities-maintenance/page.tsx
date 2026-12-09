import type { Metadata } from "next";
import { ToolStoreTradePage, toolStoreTradeMetadata } from "../tool-store";

export const metadata: Metadata = toolStoreTradeMetadata("facilities-maintenance");

export default function FacilitiesMaintenanceToolsPage() {
  return <ToolStoreTradePage slug="facilities-maintenance" />;
}
