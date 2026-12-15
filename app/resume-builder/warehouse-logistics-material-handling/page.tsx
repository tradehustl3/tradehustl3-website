import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { WAREHOUSE_LOGISTICS_LANDING } from "../warehouse-logistics-content";

export const metadata: Metadata = buildTradeLandingMetadata(WAREHOUSE_LOGISTICS_LANDING);

export default function WarehouseLogisticsResumeBuilderPage() {
  return <TradeLandingPage content={WAREHOUSE_LOGISTICS_LANDING} />;
}
