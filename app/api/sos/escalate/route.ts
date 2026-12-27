import { NextResponse } from "next/server";
import { sendWhatsApp } from "@/lib/sendWhatsApp";
import {
  buildStandardAlertBody,
  getOrRecoverSosEvent,
  updateSosEvent,
  type FallbackContextInput,
} from "@/lib/sosStore";

export const dynamic = "force-dynamic";

interface EscalateRequestBody {
  eventId?: unknown;
  fallbackContext?: FallbackContextInput;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as EscalateRequestBody | null;
  const eventId = typeof body?.eventId === "string" ? body.eventId.trim() : "";

  if (!eventId) {
    return NextResponse.json(
      {
        ok: false,
        status: "failed",
        error: "eventId is required.",
      },
      { status: 400 }
    );
  }

  const event = getOrRecoverSosEvent(eventId, body?.fallbackContext);
  if (!event) {
    return NextResponse.json(
      {
        ok: false,
        status: "failed",
        error: "SOS event not found in memory.",
      },
      { status: 404 }
    );
  }

  if (event.status === "cancelled") {
    return NextResponse.json(
      {
        ok: false,
        eventId: event.eventId,
        status: "cancelled",
        error: "SOS was cancelled with Safety PIN; WhatsApp alert suppressed.",
      },
      { status: 409 }
    );
  }

  if (
    (event.status === "escalated" || event.status === "duress_escalated") &&
    event.whatsappResult?.ok
  ) {
    return NextResponse.json(
      {
        ok: true,
        eventId: event.eventId,
        eventStatus: event.status,
        status: "sent",
        sid: event.whatsappResult.sid,
        twilioStatus: event.whatsappResult.status,
        error: null,
        whatsappBody: event.whatsappBody,
        deduplicated: true,
      },
      { status: 200 }
    );
  }

  const whatsappBody = buildStandardAlertBody(event);
  const result = await sendWhatsApp(whatsappBody);

  event.status = "escalated";
  event.escalatedAt = new Date().toISOString();
  event.whatsappBody = whatsappBody;
  event.whatsappResult = result;
  updateSosEvent(event);

  const httpStatus = result.ok
    ? 200
    : result.error?.startsWith("Missing Twilio environment")
      ? 500
      : 502;

  return NextResponse.json(
    {
      ok: result.ok,
      eventId: event.eventId,
      eventStatus: event.status,
      status: result.ok ? "sent" : "failed",
      sid: result.sid,
      twilioStatus: result.status,
      error: result.error,
      whatsappBody,
      escalatedAt: event.escalatedAt,
      location: event.location,
      reconstructedFromFallback: Boolean(event.reconstructedFromFallback),
    },
    { status: httpStatus }
  );
}
