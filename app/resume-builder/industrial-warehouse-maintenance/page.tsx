import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { INDUSTRIAL_MAINTENANCE_LANDING } from "../industrial-maintenance-content";

export const metadata: Metadata = buildTradeLandingMetadata(INDUSTRIAL_MAINTENANCE_LANDING);

export default function IndustrialMaintenanceResumeBuilderPage() {
  return <TradeLandingPage content={INDUSTRIAL_MAINTENANCE_LANDING} />;
}
