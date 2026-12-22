import assert from "node:assert/strict";
import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { runCouncil } from "@/lib/council/orchestrator";
import {
  deleteCouncilKey,
  getCouncilKey,
  getCouncilProfile,
  listCouncilKeyStatuses,
  saveCouncilKey,
  saveCouncilProfile
} from "@/lib/council/storage";
import { EMPTY_PROFILE, type CouncilExpert } from "@/lib/council/types";

async function withRuntimeDir<T>(fn: (runtimeDir: string) => Promise<T>): Promise<T> {
  const runtimeDir = await mkdtemp(path.join(tmpdir(), "agentos-council-"));
  const previous = process.env.AGENTOS_RUNTIME_DIR;
  process.env.AGENTOS_RUNTIME_DIR = runtimeDir;

  try {
    return await fn(runtimeDir);
  } finally {
    if (previous === undefined) {
      delete process.env.AGENTOS_RUNTIME_DIR;
    } else {
      process.env.AGENTOS_RUNTIME_DIR = previous;
    }
  }
}

const defaultExperts: CouncilExpert[] = [
  {
    id: "strategist",
    name: "The Strategist",
    provider: "anthropic",
    model: "claude-sonnet-4-5",
    persona: "Think in terms of long-term positioning, leverage, and second-order effects."
  },
  {
    id: "skeptic",
    name: "The Skeptic",
    provider: "openai",
    model: "gpt-4o",
    persona: "Stress-test the idea. Surface risks, failure modes, and unstated assumptions."
  },
  {
    id: "operator",
    name: "The Operator",
    provider: "google",
    model: "gemini-2.0-flash",
    persona: "Focus on execution: concrete next steps, sequencing, cost, and what to do this week."
  }
];

test("council key store keeps raw keys off the public status list", async () => {
  await withRuntimeDir(async (runtimeDir) => {
    await saveCouncilKey({
      provider: "openai",
      key: "sk-test-council-secret-value"
    });

    const stored = await getCouncilKey("openai");
    assert.equal(stored?.key, "sk-test-council-secret-value");

    const statuses = await listCouncilKeyStatuses();
    const openai = statuses.find((entry) => entry.provider === "openai");
    assert.equal(openai?.configured, true);
    assert.equal(openai?.maskedKey, "sk-t…alue");
    assert.equal(JSON.stringify(statuses).includes("sk-test-council-secret-value"), false);

    const keysFile = path.join(runtimeDir, "council-keys.json");
    const fileStat = await stat(keysFile);
    assert.equal(fileStat.mode & 0o777, 0o600);

    const onDisk = await readFile(keysFile, "utf8");
    assert.match(onDisk, /sk-test-council-secret-value/);

    await deleteCouncilKey("openai");
    assert.equal(await getCouncilKey("openai"), null);
  });
});

test("council profile persists locally and round-trips", async () => {
  await withRuntimeDir(async () => {
    const saved = await saveCouncilProfile({
      ...EMPTY_PROFILE,
      displayName: "Sean",
      role: "Operator",
      useCases: "Pressure-test product bets"
    });

    assert.equal(saved.displayName, "Sean");
    const loaded = await getCouncilProfile();
    assert.equal(loaded.role, "Operator");
    assert.equal(loaded.useCases, "Pressure-test product bets");
  });
});

test("council run reports missing BYOK keys without calling providers", async () => {
  await withRuntimeDir(async () => {
    const events = [];
    for await (const event of runCouncil(
      {
        problem: "Should we ship the council this week?",
        experts: defaultExperts,
        synthesize: true
      },
      EMPTY_PROFILE
    )) {
      events.push(event);
    }

    const errors = events.filter((event) => event.type === "expert_error");
    assert.equal(errors.length, 3);
    assert.deepEqual(
      errors.map((event) => event.name).sort(),
      ["The Operator", "The Skeptic", "The Strategist"]
    );
    for (const event of errors) {
      assert.match(event.error ?? "", /No API key configured/);
    }
    assert.equal(events.at(-1)?.type, "done");
    assert.equal(
      events.some((event) => event.type === "synthesis_result" || event.type === "expert_result"),
      false
    );
  });
});
