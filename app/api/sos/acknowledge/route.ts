import { NextResponse } from "next/server";
import {
  getOrRecoverSosEvent,
  updateSosEvent,
  type FallbackContextInput,
} from "@/lib/sosStore";

export const dynamic = "force-dynamic";

interface AcknowledgeRequestBody {
  eventId?: unknown;
  fallbackContext?: FallbackContextInput;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as AcknowledgeRequestBody | null;
  const eventId = typeof body?.eventId === "string" ? body.eventId.trim() : "";

  if (!eventId) {
    return NextResponse.json(
      {
        ok: false,
        error: "eventId is required to acknowledge an incident.",
      },
      { status: 400 }
    );
  }

  const event = getOrRecoverSosEvent(eventId, body?.fallbackContext);
  if (!event) {
    return NextResponse.json(
      {
        ok: false,
        error: "SOS event not found in memory.",
      },
      { status: 404 }
    );
  }

  if (!event.acknowledgedAt) {
    event.acknowledgedAt = new Date().toISOString();
    event.acknowledgedBy = "Safety Ops Desk";
    updateSosEvent(event);
  }

  return NextResponse.json(
    {
      ok: true,
      eventId: event.eventId,
      acknowledgedAt: event.acknowledgedAt,
      acknowledgedBy: event.acknowledgedBy,
      status: event.status,
    },
    { status: 200 }
  );
}
