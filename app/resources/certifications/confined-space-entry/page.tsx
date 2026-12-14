import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("confined-space-entry");

export default function ConfinedSpaceEntryGuidePage() {
  return <CredentialGuidePage slug="confined-space-entry" />;
}
