import { StartPathPage, startPathMetadata } from "../start-path-page";

const SLUG = "in-school";

export const metadata = startPathMetadata(SLUG);

export default function Page() {
  return <StartPathPage slug={SLUG} />;
}
