import { JourneyHub, journeyMetadata } from "../journey-hub";

export const metadata = journeyMetadata("ready-to-lead");

export default function Page() {
  return <JourneyHub slug="ready-to-lead" />;
}
