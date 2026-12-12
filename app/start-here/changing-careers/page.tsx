import { JourneyHub, journeyMetadata } from "../journey-hub";

export const metadata = journeyMetadata("changing-careers");

export default function Page() {
  return <JourneyHub slug="changing-careers" />;
}
