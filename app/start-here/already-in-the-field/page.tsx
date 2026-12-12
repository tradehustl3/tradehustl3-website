import { StartPathPage, startPathMetadata } from "../start-path-page";

const SLUG = "already-in-the-field";

export const metadata = startPathMetadata(SLUG);

export default function Page() {
  return <StartPathPage slug={SLUG} />;
}
