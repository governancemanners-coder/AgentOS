/**
 * Council of Experts — types shared across the BYOK key store, the
 * personalization profile, and the multi-model orchestration run.
 */

export type CouncilProviderId = "openai" | "anthropic" | "google" | "openai-compatible";

export type CouncilProviderDescriptor = {
  id: CouncilProviderId;
  label: string;
  /** Whether this provider needs a base URL (OpenAI-compatible gateways). */
  requiresBaseUrl: boolean;
  /** Curated, editable default model ids for the picker. */
  defaultModels: string[];
  keyHint: string;
  docsUrl: string;
};

/** A stored BYOK credential. The raw key never leaves the server. */
export type CouncilKeyRecord = {
  provider: CouncilProviderId;
  key: string;
  /** Base URL for openai-compatible gateways (OpenRouter, Groq, local, …). */
  baseUrl?: string;
  updatedAt: string;
};

/** Public view of a stored key — redacted, safe to send to the browser. */
export type CouncilKeyStatus = {
  provider: CouncilProviderId;
  configured: boolean;
  maskedKey?: string;
  baseUrl?: string;
  updatedAt?: string;
};

/** Personalization profile injected as context into every council session. */
export type CouncilProfile = {
  displayName: string;
  role: string;
  /** The user's specific use cases — the heart of personalization. */
  useCases: string;
  goals: string;
  /** How they want the experts to respond (tone, depth, format). */
  preferences: string;
  constraints: string;
  background: string;
  updatedAt?: string;
};

export const EMPTY_PROFILE: CouncilProfile = {
  displayName: "",
  role: "",
  useCases: "",
  goals: "",
  preferences: "",
  constraints: "",
  background: ""
};

/** One seat at the table: a provider + model wearing a persona. */
export type CouncilExpert = {
  id: string;
  name: string;
  provider: CouncilProviderId;
  model: string;
  /** The lens this expert argues from (e.g. "Risk & compliance skeptic"). */
  persona: string;
};

export type CouncilRunRequest = {
  problem: string;
  experts: CouncilExpert[];
  synthesize: boolean;
  /** Expert id used to reconcile the panel into one recommendation. */
  synthesizerId?: string;
  temperature?: number;
};

export type CouncilStreamEvent =
  | { type: "expert_start"; id: string; name: string }
  | { type: "expert_result"; id: string; name: string; content: string }
  | { type: "expert_error"; id: string; name: string; error: string }
  | { type: "synthesis_start" }
  | { type: "synthesis_result"; content: string }
  | { type: "synthesis_error"; error: string }
  | { type: "done" };
