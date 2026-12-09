import type { Metadata } from "next";
import { ToolStoreHub, toolStoreHubMetadata } from "./tool-store";

export const metadata: Metadata = toolStoreHubMetadata();

export default function ToolStorePage() {
  return <ToolStoreHub />;
}
