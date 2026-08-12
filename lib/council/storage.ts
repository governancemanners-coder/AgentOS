/**
 * Council of Experts — server-side persistence for BYOK keys and the
 * personalization profile. Keys live in the AgentOS runtime dir (~/.agentos)
 * with 0600 permissions, alongside the existing gateway-auth state. Raw keys
 * are only ever read server-side; the browser sees masked status only.
 */

import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { resolveAgentOsRuntimeDir } from "@/lib/agentos/runtime-auth";
import { isCouncilProviderId } from "@/lib/council/providers";
import {
  EMPTY_PROFILE,
  type CouncilKeyRecord,
  type CouncilKeyStatus,
  type CouncilProfile,
  type CouncilProviderId
} from "@/lib/council/types";

const KEYS_FILE = "council-keys.json";
const PROFILE_FILE = "council-profile.json";

function keysPath(env: NodeJS.ProcessEnv = process.env) {
  return join(resolveAgentOsRuntimeDir(env), KEYS_FILE);
}

function profilePath(env: NodeJS.ProcessEnv = process.env) {
  return join(resolveAgentOsRuntimeDir(env), PROFILE_FILE);
}

async function readJsonFile<T>(path: string): Promise<T | null> {
  try {
    const raw = await readFile(path, "utf8");
    return JSON.parse(raw) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function writeSecureFile(path: string, value: unknown) {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await chmod(path, 0o600);
}

function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) {
    return "••••";
  }
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

async function readAllKeys(): Promise<CouncilKeyRecord[]> {
  const records = await readJsonFile<CouncilKeyRecord[]>(keysPath());
  if (!Array.isArray(records)) {
    return [];
  }
  return records.filter((record) => record && isCouncilProviderId(record.provider) && typeof record.key === "string");
}

/** Raw key for one provider — server-side use only (the run route). */
export async function getCouncilKey(provider: CouncilProviderId): Promise<CouncilKeyRecord | null> {
  const records = await readAllKeys();
  return records.find((record) => record.provider === provider) ?? null;
}

/** Redacted status for every provider — safe to return to the browser. */
export async function listCouncilKeyStatuses(): Promise<CouncilKeyStatus[]> {
  const records = await readAllKeys();
  const byProvider = new Map(records.map((record) => [record.provider, record]));

  return (["anthropic", "openai", "google", "openai-compatible"] as CouncilProviderId[]).map((provider) => {
    const record = byProvider.get(provider);
    if (!record) {
      return { provider, configured: false };
    }
    return {
      provider,
      configured: true,
      maskedKey: maskKey(record.key),
      baseUrl: record.baseUrl,
      updatedAt: record.updatedAt
    };
  });
}

export async function saveCouncilKey(input: {
  provider: CouncilProviderId;
  key: string;
  baseUrl?: string;
}): Promise<void> {
  const key = input.key.trim();
  if (!key) {
    throw new Error("An API key is required.");
  }

  const records = await readAllKeys();
  const next = records.filter((record) => record.provider !== input.provider);
  next.push({
    provider: input.provider,
    key,
    baseUrl: input.baseUrl?.trim() || undefined,
    updatedAt: new Date().toISOString()
  });
  await writeSecureFile(keysPath(), next);
}

export async function deleteCouncilKey(provider: CouncilProviderId): Promise<void> {
  const records = await readAllKeys();
  const next = records.filter((record) => record.provider !== provider);
  await writeSecureFile(keysPath(), next);
}

export async function getCouncilProfile(): Promise<CouncilProfile> {
  const stored = await readJsonFile<Partial<CouncilProfile>>(profilePath());
  return { ...EMPTY_PROFILE, ...(stored ?? {}) };
}

export async function saveCouncilProfile(profile: CouncilProfile): Promise<CouncilProfile> {
  const next: CouncilProfile = {
    ...EMPTY_PROFILE,
    ...profile,
    updatedAt: new Date().toISOString()
  };
  await writeSecureFile(profilePath(), next);
  return next;
}
