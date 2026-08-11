"use client";

import { EmbeddedAppFrame } from "@/components/apps/embedded-app-frame";
import { OperationsShell } from "@/components/operations/operations-shell";
import type { MissionControlSnapshot } from "@/lib/agentos/contracts";

/**
 * Client wrapper that renders an embedded sibling app (AionUI, Agent Office)
 * inside the standard AgentOS operations chrome (sidebar + top bar). Kept as a
 * client component so the OperationsShell render-prop never crosses the
 * server/client boundary from the route's server component.
 */
export function EmbeddedAppPage({
  initialSnapshot,
  title,
  description,
  src
}: {
  initialSnapshot: MissionControlSnapshot;
  title: string;
  description?: string;
  src: string;
}) {
  return (
    <OperationsShell initialSnapshot={initialSnapshot}>
      {() => <EmbeddedAppFrame title={title} description={description} src={src} />}
    </OperationsShell>
  );
}
