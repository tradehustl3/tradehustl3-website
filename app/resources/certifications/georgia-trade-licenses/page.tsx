import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("georgia-trade-licenses");

export default function GeorgiaTradeLicensesGuidePage() {
  return <CredentialGuidePage slug="georgia-trade-licenses" />;
}
