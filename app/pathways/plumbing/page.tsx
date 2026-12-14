import { PathwayPage, pathwayMetadata } from "../pathway-page";

const SLUG = "plumbing";

export const metadata = pathwayMetadata(SLUG);

export default function Page() {
  return <PathwayPage slug={SLUG} />;
}
