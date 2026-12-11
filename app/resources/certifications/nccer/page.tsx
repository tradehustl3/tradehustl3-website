import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("nccer");

export default function NccerGuidePage() {
  return <CredentialGuidePage slug="nccer" />;
}
