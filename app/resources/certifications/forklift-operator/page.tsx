import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("forklift-operator");

export default function ForkliftOperatorGuidePage() {
  return <CredentialGuidePage slug="forklift-operator" />;
}
