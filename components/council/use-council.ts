"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { COUNCIL_PROVIDERS } from "@/lib/council/providers";
import type {
  CouncilExpert,
  CouncilKeyStatus,
  CouncilProfile,
  CouncilProviderId,
  CouncilStreamEvent
} from "@/lib/council/types";
import { EMPTY_PROFILE } from "@/lib/council/types";

export type ExpertOutcome = {
  status: "pending" | "done" | "error";
  content?: string;
  error?: string;
};

export type SynthesisState = {
  status: "idle" | "pending" | "done" | "error";
  content?: string;
  error?: string;
};

let seedCounter = 0;
function newId(prefix: string) {
  seedCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${seedCounter}`;
}

function defaultModelFor(provider: CouncilProviderId): string {
  return COUNCIL_PROVIDERS.find((entry) => entry.id === provider)?.defaultModels[0] ?? "";
}

export function makeDefaultExperts(): CouncilExpert[] {
  return [
    {
      id: newId("expert"),
      name: "The Strategist",
      provider: "anthropic",
      model: defaultModelFor("anthropic"),
      persona: "Think in terms of long-term positioning, leverage, and second-order effects."
    },
    {
      id: newId("expert"),
      name: "The Skeptic",
      provider: "openai",
      model: defaultModelFor("openai"),
      persona: "Stress-test the idea. Surface risks, failure modes, and unstated assumptions."
    },
    {
      id: newId("expert"),
      name: "The Operator",
      provider: "google",
      model: defaultModelFor("google"),
      persona: "Focus on execution: concrete next steps, sequencing, cost, and what to do this week."
    }
  ];
}

export function useCouncil() {
  const [profile, setProfile] = useState<CouncilProfile>(EMPTY_PROFILE);
  const [keys, setKeys] = useState<CouncilKeyStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [experts, setExperts] = useState<CouncilExpert[]>(makeDefaultExperts);

  const [running, setRunning] = useState(false);
  const [outcomes, setOutcomes] = useState<Record<string, ExpertOutcome>>({});
  const [synthesis, setSynthesis] = useState<SynthesisState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [profileRes, keysRes] = await Promise.all([
          fetch("/api/council/profile"),
          fetch("/api/council/keys")
        ]);
        const profileData = (await profileRes.json()) as { profile?: CouncilProfile };
        const keysData = (await keysRes.json()) as { keys?: CouncilKeyStatus[] };
        if (!cancelled) {
          if (profileData.profile) {
            setProfile(profileData.profile);
          }
          if (keysData.keys) {
            setKeys(keysData.keys);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const saveProfile = useCallback(async (next: CouncilProfile) => {
    const response = await fetch("/api/council/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next)
    });
    const data = (await response.json()) as { profile?: CouncilProfile; error?: string };
    if (!response.ok || !data.profile) {
      throw new Error(data.error ?? "Unable to save profile.");
    }
    setProfile(data.profile);
    return data.profile;
  }, []);

  const saveKey = useCallback(
    async (input: { provider: CouncilProviderId; key: string; baseUrl?: string }) => {
      const response = await fetch("/api/council/keys", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input)
      });
      const data = (await response.json()) as { keys?: CouncilKeyStatus[]; error?: string };
      if (!response.ok || !data.keys) {
        throw new Error(data.error ?? "Unable to save key.");
      }
      setKeys(data.keys);
    },
    []
  );

  const deleteKey = useCallback(async (provider: CouncilProviderId) => {
    const response = await fetch("/api/council/keys", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider })
    });
    const data = (await response.json()) as { keys?: CouncilKeyStatus[]; error?: string };
    if (!response.ok || !data.keys) {
      throw new Error(data.error ?? "Unable to delete key.");
    }
    setKeys(data.keys);
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
  }, []);

  const run = useCallback(
    async (problem: string, synthesize: boolean, synthesizerId?: string) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setRunning(true);
      setSynthesis({ status: synthesize ? "idle" : "idle" });
      setOutcomes(
        Object.fromEntries(experts.map((expert) => [expert.id, { status: "pending" as const }]))
      );

      try {
        const response = await fetch("/api/council/run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ problem, experts, synthesize, synthesizerId }),
          signal: controller.signal
        });

        if (!response.ok || !response.body) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Council run failed to start.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        for (;;) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (line.trim()) {
              applyEvent(JSON.parse(line) as CouncilStreamEvent);
            }
          }
        }
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setSynthesis({
            status: "error",
            error: error instanceof Error ? error.message : "Council run failed."
          });
        }
      } finally {
        setRunning(false);
        abortRef.current = null;
      }
    },
    [experts]
  );

  function applyEvent(event: CouncilStreamEvent) {
    switch (event.type) {
      case "expert_start":
        setOutcomes((current) => ({ ...current, [event.id]: { status: "pending" } }));
        break;
      case "expert_result":
        setOutcomes((current) => ({
          ...current,
          [event.id]: { status: "done", content: event.content }
        }));
        break;
      case "expert_error":
        setOutcomes((current) => ({
          ...current,
          [event.id]: { status: "error", error: event.error }
        }));
        break;
      case "synthesis_start":
        setSynthesis({ status: "pending" });
        break;
      case "synthesis_result":
        setSynthesis({ status: "done", content: event.content });
        break;
      case "synthesis_error":
        setSynthesis({ status: "error", error: event.error });
        break;
      case "done":
        break;
    }
  }

  return {
    loading,
    profile,
    keys,
    experts,
    setExperts,
    running,
    outcomes,
    synthesis,
    saveProfile,
    saveKey,
    deleteKey,
    run,
    stop,
    newExpertId: () => newId("expert"),
    defaultModelFor
  };
}
