import { EmbeddedAppPage } from "@/components/apps/embedded-app-page";
import { AGENT_OFFICE_URL } from "@/components/apps/embedded-apps.config";
import { getInitialControlPlaneSnapshot } from "@/lib/agentos/initial-snapshot";

export const dynamic = "force-dynamic";

export default async function AgentOfficePage() {
  const snapshot = await getInitialControlPlaneSnapshot();

  return (
    <EmbeddedAppPage
      initialSnapshot={snapshot}
      title="Agent Office"
      description="Virtual office where agents collaborate in real time."
      src={AGENT_OFFICE_URL}
    />
  );
}
