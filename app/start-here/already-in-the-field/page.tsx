import { JourneyHub, journeyMetadata } from "../journey-hub";

export const metadata = journeyMetadata("already-in-the-field");

export default function Page() {
  return <JourneyHub slug="already-in-the-field" />;
}
