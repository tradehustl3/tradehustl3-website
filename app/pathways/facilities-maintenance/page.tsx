import { PathwayPage, pathwayMetadata } from "../pathway-page";

const SLUG = "facilities-maintenance";

export const metadata = pathwayMetadata(SLUG);

export default function Page() {
  return <PathwayPage slug={SLUG} />;
}
