import { EmbeddedAppPage } from "@/components/apps/embedded-app-page";
import { AIONUI_URL } from "@/components/apps/embedded-apps.config";
import { getInitialControlPlaneSnapshot } from "@/lib/agentos/initial-snapshot";

export const dynamic = "force-dynamic";

export default async function AionUiPage() {
  const snapshot = await getInitialControlPlaneSnapshot();

  return (
    <EmbeddedAppPage
      initialSnapshot={snapshot}
      title="AionUI"
      description="Chat interface for your command-line AI agents."
      src={AIONUI_URL}
    />
  );
}
