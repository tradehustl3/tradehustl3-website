import { PathwayMap, pathwayMetadata } from "../pathway-map";

export const metadata = pathwayMetadata("facilities-maintenance");

export default function Page() {
  return <PathwayMap slug="facilities-maintenance" />;
}
