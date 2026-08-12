"use client";

import { useMemo, useState } from "react";
import { Loader2, Play, Square, Users } from "lucide-react";

import { ByokKeysManager } from "@/components/council/byok-keys-manager";
import { CouncilResults } from "@/components/council/council-results";
import { ExpertPanelEditor } from "@/components/council/expert-panel-editor";
import { ProfileEditor } from "@/components/council/profile-editor";
import { useCouncil } from "@/components/council/use-council";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";

export function CouncilConsole() {
  const council = useCouncil();
  const [problem, setProblem] = useState("");
  const [synthesize, setSynthesize] = useState(true);
  const [synthesizerId, setSynthesizerId] = useState<string>("");

  const configuredProviders = useMemo(
    () => new Set(council.keys.filter((entry) => entry.configured).map((entry) => entry.provider)),
    [council.keys]
  );
  const anyKey = configuredProviders.size > 0;

  const run = async () => {
    if (!problem.trim()) {
      toast.message("Describe the problem or decision first.");
      return;
    }
    if (!anyKey) {
      toast.error("Add at least one BYOK key before convening the council.");
      return;
    }
    const usable = council.experts.filter((expert) => configuredProviders.has(expert.provider));
    if (usable.length === 0) {
      toast.error("None of your experts use a provider you have a key for.");
      return;
    }
    await council.run(
      problem.trim(),
      synthesize,
      synthesizerId || council.experts[0]?.id
    );
  };

  if (council.loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading council…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-cyan-300" />
          <h1 className="text-lg font-semibold text-slate-100">Council of Experts</h1>
        </div>
        <p className="text-sm text-slate-400">
          Convene 3–4 AI models — each with its own persona — to reason through a problem or course of
          action, then have the chair reconcile them. Personalized to your profile, powered by your own keys.
        </p>
      </header>

      <Tabs defaultValue="council" className="w-full">
        <TabsList className="flex-wrap">
          <TabsTrigger value="council">Council</TabsTrigger>
          <TabsTrigger value="panel">Panel</TabsTrigger>
          <TabsTrigger value="keys">
            BYOK keys{anyKey ? "" : " •"}
          </TabsTrigger>
          <TabsTrigger value="profile">Personalization</TabsTrigger>
        </TabsList>

        <TabsContent value="council" className="mt-4">
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <Textarea
                value={problem}
                onChange={(event) => setProblem(event.target.value)}
                placeholder="What problem, decision, or course of action should the council think through?"
                className="min-h-[120px]"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button type="button" onClick={run} disabled={council.running}>
                  {council.running ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Deliberating…
                    </>
                  ) : (
                    <>
                      <Play className="mr-1.5 h-4 w-4" /> Convene council
                    </>
                  )}
                </Button>
                {council.running ? (
                  <Button type="button" variant="secondary" onClick={council.stop}>
                    <Square className="mr-1.5 h-4 w-4" /> Stop
                  </Button>
                ) : null}

                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={synthesize}
                    onChange={(event) => setSynthesize(event.target.checked)}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  Synthesize into one recommendation
                </label>

                {synthesize ? (
                  <label className="flex items-center gap-2 text-sm text-slate-400">
                    Chair:
                    <select
                      className="h-9 rounded-xl border border-white/10 bg-white/5 px-2 text-sm text-white"
                      value={synthesizerId}
                      onChange={(event) => setSynthesizerId(event.target.value)}
                    >
                      <option value="">Auto</option>
                      {council.experts.map((expert) => (
                        <option key={expert.id} value={expert.id}>
                          {expert.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
              {!anyKey ? (
                <p className="mt-3 text-sm text-amber-300/90">
                  Add at least one provider key under <strong>BYOK keys</strong> to get started.
                </p>
              ) : null}
            </div>

            <CouncilResults
              experts={council.experts}
              outcomes={council.outcomes}
              synthesis={council.synthesis}
            />
          </div>
        </TabsContent>

        <TabsContent value="panel" className="mt-4">
          <ExpertPanelEditor
            experts={council.experts}
            keys={council.keys}
            onChange={council.setExperts}
            newExpertId={council.newExpertId}
            defaultModelFor={council.defaultModelFor}
          />
        </TabsContent>

        <TabsContent value="keys" className="mt-4">
          <ByokKeysManager keys={council.keys} onSave={council.saveKey} onDelete={council.deleteKey} />
        </TabsContent>

        <TabsContent value="profile" className="mt-4">
          <ProfileEditor profile={council.profile} onSave={council.saveProfile} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
