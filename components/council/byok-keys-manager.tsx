"use client";

import { useState } from "react";
import { Check, KeyRound, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import { COUNCIL_PROVIDERS } from "@/lib/council/providers";
import type { CouncilKeyStatus, CouncilProviderId } from "@/lib/council/types";

export function ByokKeysManager({
  keys,
  onSave,
  onDelete
}: {
  keys: CouncilKeyStatus[];
  onSave: (input: { provider: CouncilProviderId; key: string; baseUrl?: string }) => Promise<void>;
  onDelete: (provider: CouncilProviderId) => Promise<void>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-400">
        Your keys are stored locally on this machine (<code className="text-slate-300">~/.agentos</code>,
        owner-only) and used only to call each provider directly. They never leave your server or reach the
        browser after saving.
      </p>
      <div className="grid gap-3">
        {COUNCIL_PROVIDERS.map((provider) => {
          const status = keys.find((entry) => entry.provider === provider.id);
          return (
            <ProviderKeyRow
              key={provider.id}
              providerId={provider.id}
              label={provider.label}
              keyHint={provider.keyHint}
              docsUrl={provider.docsUrl}
              requiresBaseUrl={provider.requiresBaseUrl}
              status={status}
              onSave={onSave}
              onDelete={onDelete}
            />
          );
        })}
      </div>
    </div>
  );
}

function ProviderKeyRow({
  providerId,
  label,
  keyHint,
  docsUrl,
  requiresBaseUrl,
  status,
  onSave,
  onDelete
}: {
  providerId: CouncilProviderId;
  label: string;
  keyHint: string;
  docsUrl: string;
  requiresBaseUrl: boolean;
  status?: CouncilKeyStatus;
  onSave: (input: { provider: CouncilProviderId; key: string; baseUrl?: string }) => Promise<void>;
  onDelete: (provider: CouncilProviderId) => Promise<void>;
}) {
  const [keyValue, setKeyValue] = useState("");
  const [baseUrl, setBaseUrl] = useState(status?.baseUrl ?? "");
  const [busy, setBusy] = useState(false);

  const configured = status?.configured ?? false;

  const save = async () => {
    if (!keyValue.trim()) {
      toast.message("Enter an API key first.");
      return;
    }
    setBusy(true);
    try {
      await onSave({
        provider: providerId,
        key: keyValue.trim(),
        baseUrl: requiresBaseUrl ? baseUrl.trim() || undefined : undefined
      });
      setKeyValue("");
      toast.success(`${label} key saved.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save key.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await onDelete(providerId);
      toast.success(`${label} key removed.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to remove key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-cyan-300" />
          <span className="text-sm font-semibold text-slate-100">{label}</span>
        </div>
        {configured ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
            <Check className="h-3.5 w-3.5" /> {status?.maskedKey ?? "configured"}
          </span>
        ) : (
          <a href={docsUrl} target="_blank" rel="noreferrer" className="text-xs text-cyan-300 hover:underline">
            Get a key
          </a>
        )}
      </div>

      {requiresBaseUrl ? (
        <div className="mb-2">
          <Label className="text-xs text-slate-400">Base URL</Label>
          <Input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://openrouter.ai/api/v1"
            className="mt-1"
          />
        </div>
      ) : null}

      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Label className="text-xs text-slate-400">{configured ? "Replace key" : "API key"}</Label>
          <Input
            type="password"
            value={keyValue}
            onChange={(event) => setKeyValue(event.target.value)}
            placeholder={keyHint}
            className="mt-1"
            autoComplete="off"
          />
        </div>
        <Button type="button" onClick={save} disabled={busy} size="sm">
          Save
        </Button>
        {configured ? (
          <Button type="button" variant="ghost" size="icon" onClick={remove} disabled={busy} aria-label="Remove key">
            <Trash2 className="h-4 w-4 text-rose-300" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
