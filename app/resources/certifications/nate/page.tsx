import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("nate");

export default function NateGuidePage() {
  return <CredentialGuidePage slug="nate" />;
}
