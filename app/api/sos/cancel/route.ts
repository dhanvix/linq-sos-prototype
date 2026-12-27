import { NextResponse } from "next/server";
import { sendWhatsApp } from "@/lib/sendWhatsApp";
import {
  buildDuressAlertBody,
  DURESS_PIN,
  getOrRecoverSosEvent,
  SAFETY_PIN,
  updateSosEvent,
  type FallbackContextInput,
} from "@/lib/sosStore";

export const dynamic = "force-dynamic";

interface CancelRequestBody {
  eventId?: unknown;
  pin?: unknown;
  fallbackContext?: FallbackContextInput;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as CancelRequestBody | null;

  const eventId = typeof body?.eventId === "string" ? body.eventId.trim() : "";
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

  if (!eventId || !pin) {
    return NextResponse.json(
      {
        ok: false,
        error: "Both eventId and pin are required.",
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

  if (pin === SAFETY_PIN) {
    if (event.status === "escalated" || event.status === "duress_escalated") {
      return NextResponse.json(
        {
          ok: false,
          eventId: event.eventId,
          status: event.status,
          error: "Alert already escalated; Safety PIN cannot undo a sent alert.",
        },
        { status: 409 }
      );
    }

    event.status = "cancelled";
    event.cancelledAt = event.cancelledAt ?? new Date().toISOString();
    updateSosEvent(event);

    return NextResponse.json(
      {
        ok: true,
        eventId: event.eventId,
        status: event.status,
        cancelledAt: event.cancelledAt,
        whatsappSent: false,
        message: "SOS cancelled with Safety PIN. No WhatsApp alert sent.",
        reconstructedFromFallback: Boolean(event.reconstructedFromFallback),
      },
      { status: 200 }
    );
  }

  if (pin === DURESS_PIN) {
    if (event.status === "duress_escalated" && event.whatsappResult?.ok) {
      return NextResponse.json(
        {
          ok: true,
          eventId: event.eventId,
          status: "duress_escalated",
          sid: event.whatsappResult.sid,
          twilioStatus: event.whatsappResult.status,
          error: null,
          whatsappBody: event.whatsappBody,
          deduplicated: true,
        },
        { status: 200 }
      );
    }

    const whatsappBody = buildDuressAlertBody(event);
    const result = await sendWhatsApp(whatsappBody);

    event.status = "duress_escalated";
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
        status: "duress_escalated",
        deliveryStatus: result.ok ? "sent" : "failed",
        sid: result.sid,
        twilioStatus: result.status,
        error: result.error,
        whatsappBody,
        escalatedAt: event.escalatedAt,
        reconstructedFromFallback: Boolean(event.reconstructedFromFallback),
      },
      { status: httpStatus }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      eventId: event.eventId,
      status: event.status,
      error: "Incorrect PIN. Try again.",
    },
    { status: 400 }
  );
}
