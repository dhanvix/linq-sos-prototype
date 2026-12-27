import { NextResponse } from "next/server";
import { createSosEvent, type ArmLocationInput } from "@/lib/sosStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as ArmLocationInput;
    const event = createSosEvent(body);

    return NextResponse.json(
      {
        ok: true,
        eventId: event.eventId,
        expiresAt: event.expiresAt,
        armedAt: event.armedAt,
        riderName: event.riderName,
        driverName: event.driverName,
        vehicleNumber: event.vehicleNumber,
        location: event.location,
        status: event.status,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to arm SOS event",
      },
      { status: 400 }
    );
  }
}
