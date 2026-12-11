import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("osha-outreach-10-30");

export default function OshaOutreach1030GuidePage() {
  return <CredentialGuidePage slug="osha-outreach-10-30" />;
}
