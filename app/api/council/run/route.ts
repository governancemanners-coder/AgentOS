import { z } from "zod";

import { getCouncilProfile } from "@/lib/council/storage";
import { runCouncil } from "@/lib/council/orchestrator";
import { redactErrorMessage } from "@/lib/security/redaction";
import type { CouncilStreamEvent } from "@/lib/council/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const providerSchema = z.enum(["openai", "anthropic", "google", "openai-compatible"]);

const expertSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(120),
  provider: providerSchema,
  model: z.string().min(1).max(200),
  persona: z.string().max(4000).default("")
});

const runSchema = z.object({
  problem: z.string().min(1).max(20000),
  experts: z.array(expertSchema).min(1).max(6),
  synthesize: z.boolean().default(true),
  synthesizerId: z.string().max(64).optional(),
  temperature: z.number().min(0).max(2).optional()
});

export async function POST(request: Request) {
  let input: z.infer<typeof runSchema>;
  try {
    input = runSchema.parse(await request.json());
  } catch (error) {
    return new Response(
      JSON.stringify({ error: redactErrorMessage(error, "Invalid council request.") }),
      { status: 400, headers: { "content-type": "application/json" } }
    );
  }

  const profile = await getCouncilProfile();
  const encoder = new TextEncoder();
  const abortController = new AbortController();
  request.signal.addEventListener("abort", () => abortController.abort());

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: CouncilStreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      try {
        for await (const event of runCouncil(input, profile, abortController.signal)) {
          send(event);
        }
      } catch (error) {
        send({
          type: "synthesis_error",
          error: redactErrorMessage(error, "Council run failed.")
        });
        send({ type: "done" });
      } finally {
        controller.close();
      }
    },
    cancel() {
      abortController.abort();
    }
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no"
    }
  });
}
