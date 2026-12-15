import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { LANDSCAPING_LANDING } from "../landscaping-content";

export const metadata: Metadata = buildTradeLandingMetadata(LANDSCAPING_LANDING);

export default function LandscapingResumeBuilderPage() {
  return <TradeLandingPage content={LANDSCAPING_LANDING} />;
}
