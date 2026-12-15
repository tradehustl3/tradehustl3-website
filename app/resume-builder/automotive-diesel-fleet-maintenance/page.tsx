import type { Metadata } from "next";
import { TradeLandingPage } from "../trade-landing";
import { buildTradeLandingMetadata } from "../trade-landing-content";
import { AUTOMOTIVE_DIESEL_LANDING } from "../automotive-diesel-content";

export const metadata: Metadata = buildTradeLandingMetadata(AUTOMOTIVE_DIESEL_LANDING);

export default function AutomotiveDieselResumeBuilderPage() {
  return <TradeLandingPage content={AUTOMOTIVE_DIESEL_LANDING} />;
}
