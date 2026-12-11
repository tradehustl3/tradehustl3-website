import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("aws-certified-welder");

export default function AwsCertifiedWelderGuidePage() {
  return <CredentialGuidePage slug="aws-certified-welder" />;
}
