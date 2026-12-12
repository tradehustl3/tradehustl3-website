import { StartPathPage, startPathMetadata } from "../start-path-page";

const SLUG = "ready-to-lead";

export const metadata = startPathMetadata(SLUG);

export default function Page() {
  return <StartPathPage slug={SLUG} />;
}
