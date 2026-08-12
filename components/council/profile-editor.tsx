"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import type { CouncilProfile } from "@/lib/council/types";

const FIELDS: Array<{
  key: keyof Omit<CouncilProfile, "updatedAt">;
  label: string;
  placeholder: string;
  long?: boolean;
}> = [
  { key: "displayName", label: "Your name", placeholder: "e.g. Alex" },
  { key: "role", label: "Your role", placeholder: "e.g. Solo founder, ops lead, attorney…" },
  {
    key: "useCases",
    label: "Your primary use cases",
    placeholder: "What do you actually use this for? e.g. pressure-testing product bets, drafting client strategy, weekly planning…",
    long: true
  },
  {
    key: "goals",
    label: "Goals & priorities",
    placeholder: "What are you optimizing for right now?",
    long: true
  },
  {
    key: "preferences",
    label: "How you want answers",
    placeholder: "Tone, depth, format. e.g. blunt, bullet points first, always give a recommendation…",
    long: true
  },
  {
    key: "constraints",
    label: "Constraints",
    placeholder: "Budget, time, stack, compliance, team size…",
    long: true
  },
  {
    key: "background",
    label: "Background the council should assume",
    placeholder: "Anything recurring the experts should always know about you or your work.",
    long: true
  }
];

export function ProfileEditor({
  profile,
  onSave
}: {
  profile: CouncilProfile;
  onSave: (profile: CouncilProfile) => Promise<CouncilProfile>;
}) {
  const [draft, setDraft] = useState<CouncilProfile>(profile);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const update = (key: keyof CouncilProfile, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setBusy(true);
    try {
      await onSave(draft);
      toast.success("Personalization saved. The council will use this from now on.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-400">
        This profile is injected into every council session so the experts reason about{" "}
        <em>your</em> situation, not a generic one. Stored locally, owner-only.
      </p>

      <div className="grid gap-4">
        {FIELDS.map((field) =>
          field.long ? (
            <div key={field.key}>
              <Label htmlFor={`profile-${field.key}`} className="text-sm text-slate-200">
                {field.label}
              </Label>
              <Textarea
                id={`profile-${field.key}`}
                value={draft[field.key] ?? ""}
                onChange={(event) => update(field.key, event.target.value)}
                placeholder={field.placeholder}
                className="mt-1.5"
              />
            </div>
          ) : (
            <div key={field.key}>
              <Label htmlFor={`profile-${field.key}`} className="text-sm text-slate-200">
                {field.label}
              </Label>
              <Input
                id={`profile-${field.key}`}
                value={draft[field.key] ?? ""}
                onChange={(event) => update(field.key, event.target.value)}
                placeholder={field.placeholder}
                className="mt-1.5"
              />
            </div>
          )
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={busy}>
          Save personalization
        </Button>
        {profile.updatedAt ? (
          <span className="text-xs text-slate-500">
            Last saved {new Date(profile.updatedAt).toLocaleString()}
          </span>
        ) : null}
      </div>
    </div>
  );
}
