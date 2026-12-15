import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { COMMERCIAL_DRIVING_LANDING } from "../commercial-driving-content";

export const metadata: Metadata = buildTradeLandingMetadata(COMMERCIAL_DRIVING_LANDING);

export default function CommercialDrivingResumeBuilderPage() {
  return <TradeLandingPage content={COMMERCIAL_DRIVING_LANDING} />;
}
