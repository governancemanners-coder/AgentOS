"use client";

import { AlertTriangle, Loader2, Sparkles } from "lucide-react";

import type { CouncilExpert } from "@/lib/council/types";
import type { ExpertOutcome, SynthesisState } from "@/components/council/use-council";

export function CouncilResults({
  experts,
  outcomes,
  synthesis
}: {
  experts: CouncilExpert[];
  outcomes: Record<string, ExpertOutcome>;
  synthesis: SynthesisState;
}) {
  const hasAny =
    Object.keys(outcomes).length > 0 || synthesis.status !== "idle";

  if (!hasAny) {
    return (
      <div className="flex h-full min-h-[240px] items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center text-sm text-slate-500">
        Pose a problem and convene the council. Each expert answers independently, then the chair
        reconciles them into one recommendation.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {synthesis.status !== "idle" ? <SynthesisCard synthesis={synthesis} /> : null}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {experts.map((expert) => (
          <ExpertCard key={expert.id} expert={expert} outcome={outcomes[expert.id]} />
        ))}
      </div>
    </div>
  );
}

function SynthesisCard({ synthesis }: { synthesis: SynthesisState }) {
  return (
    <div className="rounded-2xl border border-cyan-400/25 bg-cyan-400/[0.06] p-5">
      <div className="mb-2 flex items-center gap-2 text-cyan-200">
        <Sparkles className="h-4 w-4" />
        <span className="text-sm font-semibold">Chair&apos;s synthesis</span>
        {synthesis.status === "pending" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      </div>
      {synthesis.status === "error" ? (
        <p className="text-sm text-rose-300">{synthesis.error}</p>
      ) : (
        <ProseBlock text={synthesis.content ?? (synthesis.status === "pending" ? "Reconciling the panel…" : "")} />
      )}
    </div>
  );
}

function ExpertCard({ expert, outcome }: { expert: CouncilExpert; outcome?: ExpertOutcome }) {
  const status = outcome?.status ?? "pending";
  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-100">{expert.name}</span>
        <span className="text-[11px] uppercase tracking-wide text-slate-500">{expert.model}</span>
      </div>
      {status === "pending" ? (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
        </div>
      ) : status === "error" ? (
        <div className="flex items-start gap-2 text-sm text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{outcome?.error}</span>
        </div>
      ) : (
        <ProseBlock text={outcome?.content ?? ""} />
      )}
    </div>
  );
}

function ProseBlock({ text }: { text: string }) {
  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{text}</div>
  );
}
