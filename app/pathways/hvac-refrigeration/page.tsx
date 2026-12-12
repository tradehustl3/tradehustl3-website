import { PathwayMap, pathwayMetadata } from "../pathway-map";

export const metadata = pathwayMetadata("hvac-refrigeration");

export default function Page() {
  return <PathwayMap slug="hvac-refrigeration" />;
}
