"use client";

import { CouncilConsole } from "@/components/council/council-console";
import { OperationsShell } from "@/components/operations/operations-shell";
import type { MissionControlSnapshot } from "@/lib/agentos/contracts";

/**
 * Council of Experts rendered inside the standard AgentOS operations chrome
 * (sidebar + top bar). Kept as a client component so the OperationsShell
 * render-prop never crosses the server/client boundary.
 */
export function CouncilPage({ initialSnapshot }: { initialSnapshot: MissionControlSnapshot }) {
  return (
    <OperationsShell initialSnapshot={initialSnapshot}>
      {() => (
        <div className="mx-auto w-full max-w-[1400px]">
          <CouncilConsole />
        </div>
      )}
    </OperationsShell>
  );
}
