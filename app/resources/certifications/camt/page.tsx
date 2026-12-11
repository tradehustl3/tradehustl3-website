import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("camt");

export default function CamtGuidePage() {
  return <CredentialGuidePage slug="camt" />;
}
