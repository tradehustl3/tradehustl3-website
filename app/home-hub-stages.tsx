import { HUB_ORGANIZATION_LINK, HUB_STAGES } from "./home-hub-stages-data";
import { HubStagePicker } from "./home-hub-stage-picker";
import { journeyForHubStage, journeyPath } from "./start-here/journeys";

/**
 * Server wrapper: the stage data reads the trade catalog for its counts, so it
 * is resolved here and handed to the client picker as plain props. That keeps
 * the catalog out of the browser bundle. Each stage also links to its full
 * Start Here hub.
 */
export function HubStages() {
  const hubLinks = Object.fromEntries(
    HUB_STAGES.flatMap((stage) => {
      const journey = journeyForHubStage(stage.id);
      return journey ? [[stage.id, journeyPath(journey.slug)]] : [];
    }),
  );
  return <HubStagePicker stages={HUB_STAGES} organization={HUB_ORGANIZATION_LINK} hubLinks={hubLinks} />;
}
