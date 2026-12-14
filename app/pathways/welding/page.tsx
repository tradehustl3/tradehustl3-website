import { PathwayPage, pathwayMetadata } from "../pathway-page";

const SLUG = "welding";

export const metadata = pathwayMetadata(SLUG);

export default function Page() {
  return <PathwayPage slug={SLUG} />;
}
