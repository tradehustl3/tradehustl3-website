import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { ROOFING_LANDING } from "../roofing-content";

export const metadata: Metadata = buildTradeLandingMetadata(ROOFING_LANDING);

export default function RoofingResumeBuilderPage() {
  return <TradeLandingPage content={ROOFING_LANDING} />;
}
