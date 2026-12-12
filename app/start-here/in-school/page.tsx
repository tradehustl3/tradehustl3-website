import { JourneyHub, journeyMetadata } from "../journey-hub";

export const metadata = journeyMetadata("in-school");

export default function Page() {
  return <JourneyHub slug="in-school" />;
}
