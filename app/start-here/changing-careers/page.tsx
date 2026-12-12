import { StartPathPage, startPathMetadata } from "../start-path-page";

const SLUG = "changing-careers";

export const metadata = startPathMetadata(SLUG);

export default function Page() {
  return <StartPathPage slug={SLUG} />;
}
