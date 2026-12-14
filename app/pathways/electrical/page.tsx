import { PathwayPage, pathwayMetadata } from "../pathway-page";

const SLUG = "electrical";

export const metadata = pathwayMetadata(SLUG);

export default function Page() {
  return <PathwayPage slug={SLUG} />;
}
