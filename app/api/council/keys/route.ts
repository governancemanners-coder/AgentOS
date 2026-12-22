import { NextResponse } from "next/server";
import { z } from "zod";

import { redactErrorMessage } from "@/lib/security/redaction";
import {
  deleteCouncilKey,
  listCouncilKeyStatuses,
  saveCouncilKey
} from "@/lib/council/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const providerSchema = z.enum(["openai", "anthropic", "google", "openai-compatible"]);

const saveKeySchema = z.object({
  provider: providerSchema,
  key: z.string().min(1).max(4096),
  baseUrl: z.string().url().max(2048).optional()
});

const deleteKeySchema = z.object({
  provider: providerSchema
});

export async function GET() {
  try {
    return NextResponse.json({ keys: await listCouncilKeyStatuses() });
  } catch (error) {
    return NextResponse.json(
      { error: redactErrorMessage(error, "Unable to read BYOK keys.") },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const input = saveKeySchema.parse(await request.json());
    await saveCouncilKey(input);
    return NextResponse.json({ keys: await listCouncilKeyStatuses() });
  } catch (error) {
    return NextResponse.json(
      { error: redactErrorMessage(error, "Unable to save the BYOK key.") },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const input = deleteKeySchema.parse(await request.json());
    await deleteCouncilKey(input.provider);
    return NextResponse.json({ keys: await listCouncilKeyStatuses() });
  } catch (error) {
    return NextResponse.json(
      { error: redactErrorMessage(error, "Unable to delete the BYOK key.") },
      { status: 400 }
    );
  }
}
