import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("first-aid-cpr");

export default function FirstAidCprGuidePage() {
  return <CredentialGuidePage slug="first-aid-cpr" />;
}
