"use client";

import { Plus, Trash2, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COUNCIL_PROVIDERS, getCouncilProvider } from "@/lib/council/providers";
import type { CouncilExpert, CouncilKeyStatus, CouncilProviderId } from "@/lib/council/types";

const selectClass =
  "mt-1 h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60";

export function ExpertPanelEditor({
  experts,
  keys,
  onChange,
  newExpertId,
  defaultModelFor
}: {
  experts: CouncilExpert[];
  keys: CouncilKeyStatus[];
  onChange: (experts: CouncilExpert[]) => void;
  newExpertId: () => string;
  defaultModelFor: (provider: CouncilProviderId) => string;
}) {
  const update = (id: string, patch: Partial<CouncilExpert>) =>
    onChange(experts.map((expert) => (expert.id === id ? { ...expert, ...patch } : expert)));

  const remove = (id: string) => onChange(experts.filter((expert) => expert.id !== id));

  const add = () => {
    if (experts.length >= 6) {
      return;
    }
    onChange([
      ...experts,
      {
        id: newExpertId(),
        name: `Expert ${experts.length + 1}`,
        provider: "anthropic",
        model: defaultModelFor("anthropic"),
        persona: ""
      }
    ]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-200">The panel ({experts.length})</h3>
        <Button type="button" variant="secondary" size="sm" onClick={add} disabled={experts.length >= 6}>
          <Plus className="mr-1.5 h-4 w-4" /> Add expert
        </Button>
      </div>

      <div className="grid gap-3">
        {experts.map((expert) => {
          const providerConfigured = keys.find((entry) => entry.provider === expert.provider)?.configured;
          const models = getCouncilProvider(expert.provider)?.defaultModels ?? [];
          const modelOptions = models.includes(expert.model) ? models : [expert.model, ...models];
          return (
            <div key={expert.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-cyan-300" />
                  <Input
                    value={expert.name}
                    onChange={(event) => update(expert.id, { name: event.target.value })}
                    className="h-9 w-56 font-semibold"
                    aria-label="Expert name"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(expert.id)}
                  disabled={experts.length <= 1}
                  aria-label="Remove expert"
                >
                  <Trash2 className="h-4 w-4 text-rose-300" />
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label className="text-xs text-slate-400">Provider</Label>
                  <select
                    className={selectClass}
                    value={expert.provider}
                    onChange={(event) => {
                      const provider = event.target.value as CouncilProviderId;
                      update(expert.id, { provider, model: defaultModelFor(provider) });
                    }}
                  >
                    {COUNCIL_PROVIDERS.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.label}
                      </option>
                    ))}
                  </select>
                  {providerConfigured ? null : (
                    <span className="mt-1 block text-xs text-amber-300/90">No key yet — add one in BYOK keys.</span>
                  )}
                </div>

                <div>
                  <Label className="text-xs text-slate-400">Model</Label>
                  <input
                    className={selectClass}
                    list={`models-${expert.id}`}
                    value={expert.model}
                    onChange={(event) => update(expert.id, { model: event.target.value })}
                    placeholder="model id"
                  />
                  <datalist id={`models-${expert.id}`}>
                    {modelOptions.map((model) => (
                      <option key={model} value={model} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="mt-3">
                <Label className="text-xs text-slate-400">Persona / lens</Label>
                <Textarea
                  value={expert.persona}
                  onChange={(event) => update(expert.id, { persona: event.target.value })}
                  placeholder="What perspective does this expert argue from?"
                  className="mt-1 min-h-[64px]"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
