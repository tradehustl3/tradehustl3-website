import { StartPathPage, startPathMetadata } from "../start-path-page";

const SLUG = "new-to-the-trades";

export const metadata = startPathMetadata(SLUG);

export default function Page() {
  return <StartPathPage slug={SLUG} />;
}
