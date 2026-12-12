import { JourneyHub, journeyMetadata } from "../journey-hub";

export const metadata = journeyMetadata("new-to-the-trades");

export default function Page() {
  return <JourneyHub slug="new-to-the-trades" />;
}
