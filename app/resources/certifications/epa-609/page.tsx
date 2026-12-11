import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("epa-609");

export default function Epa609GuidePage() {
  return <CredentialGuidePage slug="epa-609" />;
}
