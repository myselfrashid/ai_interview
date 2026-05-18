import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null) {
      const payload = body as { stage?: unknown; detail?: unknown };
      const stage = typeof payload.stage === "string" ? payload.stage : "unknown";
      console.log("[InterviewTrace]", stage, payload.detail ?? {});
    } else {
      console.log("[InterviewTrace]", "invalid_payload", body);
    }
  } catch (error) {
    console.log("[InterviewTrace]", "parse_error", error);
  }

  return NextResponse.json({ ok: true });
}

