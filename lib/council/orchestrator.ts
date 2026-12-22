/**
 * Council of Experts — orchestration. Fans a problem out to the selected
 * experts in parallel, injecting the user's personalization profile into every
 * prompt, then optionally runs a synthesis pass that reconciles the panel into
 * one recommendation. Emits an async stream of events so the UI can render
 * each expert as it lands.
 */

import { callExpertModel } from "@/lib/council/providers";
import { getCouncilKey } from "@/lib/council/storage";
import type {
  CouncilExpert,
  CouncilProfile,
  CouncilRunRequest,
  CouncilStreamEvent
} from "@/lib/council/types";

function profileContext(profile: CouncilProfile): string {
  const lines: string[] = [];
  const add = (label: string, value: string) => {
    const trimmed = value.trim();
    if (trimmed) {
      lines.push(`- ${label}: ${trimmed}`);
    }
  };

  add("Name", profile.displayName);
  add("Role", profile.role);
  add("Primary use cases", profile.useCases);
  add("Goals", profile.goals);
  add("Background", profile.background);
  add("Constraints", profile.constraints);
  add("Response preferences", profile.preferences);

  if (lines.length === 0) {
    return "";
  }

  return [
    "You are advising a specific person. Tailor your reasoning to their context:",
    ...lines
  ].join("\n");
}

function expertSystemPrompt(expert: CouncilExpert, profile: CouncilProfile): string {
  const parts = [
    `You are "${expert.name}", one member of a council of expert advisors convened to think through a problem.`,
    expert.persona.trim()
      ? `Your perspective and mandate: ${expert.persona.trim()}`
      : "Bring a rigorous, independent perspective.",
    "Argue your own view directly. Do not hedge into a bland consensus — the value of a council is distinct viewpoints. Be concrete and actionable. Call out risks, assumptions, and what you would do next."
  ];

  const context = profileContext(profile);
  if (context) {
    parts.push(context);
  }

  return parts.join("\n\n");
}

function synthesisSystemPrompt(profile: CouncilProfile): string {
  const parts = [
    "You are the council chair. Several expert advisors have each given their independent take on a problem. Reconcile them into a single, decisive briefing.",
    "Produce: (1) where the experts agree, (2) the key tensions or disagreements, (3) a clear recommended course of action with the reasoning, and (4) the top risks to watch. Be concise and direct."
  ];
  const context = profileContext(profile);
  if (context) {
    parts.push(context);
  }
  return parts.join("\n\n");
}

async function runExpert(
  expert: CouncilExpert,
  problem: string,
  profile: CouncilProfile,
  temperature: number | undefined,
  signal: AbortSignal | undefined
): Promise<CouncilStreamEvent> {
  const key = await getCouncilKey(expert.provider);
  if (!key) {
    return {
      type: "expert_error",
      id: expert.id,
      name: expert.name,
      error: `No API key configured for ${expert.provider}. Add one under BYOK keys.`
    };
  }

  try {
    const content = await callExpertModel({
      key,
      model: expert.model,
      system: expertSystemPrompt(expert, profile),
      prompt: problem,
      temperature,
      signal
    });
    return { type: "expert_result", id: expert.id, name: expert.name, content };
  } catch (error) {
    return {
      type: "expert_error",
      id: expert.id,
      name: expert.name,
      error: error instanceof Error ? error.message : "Expert call failed."
    };
  }
}

/**
 * Runs the council, yielding events as work completes. Experts run
 * concurrently; results are surfaced in completion order.
 */
export async function* runCouncil(
  request: CouncilRunRequest,
  profile: CouncilProfile,
  signal?: AbortSignal
): AsyncGenerator<CouncilStreamEvent> {
  const { experts, problem, temperature } = request;

  for (const expert of experts) {
    yield { type: "expert_start", id: expert.id, name: expert.name };
  }

  const pending = new Map(
    experts.map((expert) => {
      const promise = runExpert(expert, problem, profile, temperature, signal).then((event) => ({
        expertId: expert.id,
        event
      }));
      return [expert.id, promise] as const;
    })
  );

  const answers: Array<{ name: string; content: string }> = [];

  while (pending.size > 0) {
    const { expertId, event } = await Promise.race(pending.values());
    pending.delete(expertId);
    if (event.type === "expert_result") {
      answers.push({ name: event.name, content: event.content });
    }
    yield event;
  }

  if (!request.synthesize || answers.length === 0) {
    yield { type: "done" };
    return;
  }

  const synthesizer =
    experts.find((expert) => expert.id === request.synthesizerId) ?? experts[0];
  const synthKey = await getCouncilKey(synthesizer.provider);

  if (!synthKey) {
    yield { type: "synthesis_error", error: `No API key configured for ${synthesizer.provider}.` };
    yield { type: "done" };
    return;
  }

  yield { type: "synthesis_start" };

  const transcript = answers
    .map((answer) => `### ${answer.name}\n${answer.content}`)
    .join("\n\n");
  const synthPrompt = `The problem posed to the council:\n\n${problem}\n\nThe experts' responses:\n\n${transcript}`;

  try {
    const content = await callExpertModel({
      key: synthKey,
      model: synthesizer.model,
      system: synthesisSystemPrompt(profile),
      prompt: synthPrompt,
      temperature,
      signal
    });
    yield { type: "synthesis_result", content };
  } catch (error) {
    yield {
      type: "synthesis_error",
      error: error instanceof Error ? error.message : "Synthesis failed."
    };
  }

  yield { type: "done" };
}
