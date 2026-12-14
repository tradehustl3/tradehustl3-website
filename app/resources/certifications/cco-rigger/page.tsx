import type { Metadata } from "next";
import { CredentialGuidePage, credentialGuideMetadata } from "../credential-guide";

export const metadata: Metadata = credentialGuideMetadata("cco-rigger");

export default function CcoRiggerGuidePage() {
  return <CredentialGuidePage slug="cco-rigger" />;
}
