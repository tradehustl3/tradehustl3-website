import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("aerial-lift-operator");

export default function AerialLiftOperatorGuidePage() {
  return <CredentialGuidePage slug="aerial-lift-operator" />;
}
