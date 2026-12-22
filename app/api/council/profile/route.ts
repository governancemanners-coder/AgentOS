import { NextResponse } from "next/server";
import { z } from "zod";

import { redactErrorMessage } from "@/lib/security/redaction";
import { getCouncilProfile, saveCouncilProfile } from "@/lib/council/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const field = z.string().max(8000).optional().default("");

const profileSchema = z.object({
  displayName: field,
  role: field,
  useCases: field,
  goals: field,
  preferences: field,
  constraints: field,
  background: field
});

export async function GET() {
  try {
    return NextResponse.json({ profile: await getCouncilProfile() });
  } catch (error) {
    return NextResponse.json(
      { error: redactErrorMessage(error, "Unable to read the profile.") },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const input = profileSchema.parse(await request.json());
    const profile = await saveCouncilProfile(input);
    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json(
      { error: redactErrorMessage(error, "Unable to save the profile.") },
      { status: 400 }
    );
  }
}
