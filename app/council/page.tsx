import { CouncilPage } from "@/components/council/council-page";
import { getInitialControlPlaneSnapshot } from "@/lib/agentos/initial-snapshot";

export const dynamic = "force-dynamic";

export default async function Council() {
  const snapshot = await getInitialControlPlaneSnapshot();
  return <CouncilPage initialSnapshot={snapshot} />;
}
