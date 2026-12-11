import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("epa-608");

export default function Epa608GuidePage() {
  return <CredentialGuidePage slug="epa-608" />;
}
