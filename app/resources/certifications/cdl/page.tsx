import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("cdl");

export default function CdlGuidePage() {
  return <CredentialGuidePage slug="cdl" />;
}
