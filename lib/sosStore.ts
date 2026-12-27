import { randomUUID } from "node:crypto";
import type { WhatsAppSendResult } from "./sendWhatsApp";

export type SosEventStatus =
  | "armed"
  | "cancelled"
  | "escalated"
  | "duress_escalated";

export interface SosLocation {
  lat: number;
  lng: number;
  accuracy: number;
  status: "live" | "outdated";
  source: "browser_gps" | "fallback_gachibowli";
  label: string;
}

export interface SosEventRecord {
  eventId: string;
  riderName: string;
  driverName: string;
  vehicleNumber: string;
  location: SosLocation;
  armedAt: string;
  expiresAt: string;
  status: SosEventStatus;
  cancelledAt: string | null;
  escalatedAt: string | null;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  whatsappBody: string | null;
  whatsappResult: WhatsAppSendResult | null;
  reconstructedFromFallback?: boolean;
}

export interface ArmLocationInput {
  lat?: unknown;
  lng?: unknown;
  accuracy?: unknown;
  locationPermissionDenied?: unknown;
  locationStatus?: unknown;
}

export interface FallbackContextInput {
  armedAt?: string;
  expiresAt?: string;
  location?: ArmLocationInput;
}

export const DEMO_RIDER_NAME = "Priya";
export const DEMO_DRIVER_NAME = "Ramesh";
export const DEMO_VEHICLE_NUMBER = "TS09 AB 1234";
export const SAFETY_PIN = "1234";
export const DURESS_PIN = "9999";
export const SOS_WINDOW_MS = 10_000;

export const GACHIBOWLI_FALLBACK_LOCATION: SosLocation = {
  lat: 17.4401,
  lng: 78.3489,
  accuracy: 850,
  status: "outdated",
  source: "fallback_gachibowli",
  label: "Gachibowli, Hyderabad (Last-known pin)",
};

const globalForSos = globalThis as typeof globalThis & {
  __linqSosEvents?: Map<string, SosEventRecord>;
};

function getSosStore(): Map<string, SosEventRecord> {
  if (!globalForSos.__linqSosEvents) {
    globalForSos.__linqSosEvents = new Map<string, SosEventRecord>();
  }
  return globalForSos.__linqSosEvents;
}

export function sanitizeLocation(input?: ArmLocationInput | null): SosLocation {
  if (!input || input.locationPermissionDenied === true || input.locationStatus === "outdated") {
    return { ...GACHIBOWLI_FALLBACK_LOCATION };
  }

  const lat = typeof input.lat === "number" ? input.lat : Number(input.lat);
  const lng = typeof input.lng === "number" ? input.lng : Number(input.lng);
  const rawAcc =
    typeof input.accuracy === "number" ? input.accuracy : Number(input.accuracy);

  const validCoords =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  if (!validCoords) {
    return { ...GACHIBOWLI_FALLBACK_LOCATION };
  }

  const accuracy =
    Number.isFinite(rawAcc) && rawAcc > 0 ? Math.round(rawAcc) : 25;

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    accuracy,
    status: "live",
    source: "browser_gps",
    label: "Live Browser GPS",
  };
}

export function formatGoogleMapsLink(location: SosLocation): string {
  return `https://maps.google.com/?q=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`;
}

export function buildStandardAlertBody(event: SosEventRecord): string {
  const mapsLink = formatGoogleMapsLink(event.location);
  const locationSegment =
    event.location.status === "outdated" ? `${mapsLink} (Outdated)` : mapsLink;
  const accuracySegment =
    event.location.status === "outdated"
      ? `${Math.round(event.location.accuracy)}m (Outdated)`
      : `${Math.round(event.location.accuracy)}m`;

  return `SOS ALERT: ${event.riderName} needs help! Driver: ${event.driverName} | Vehicle: ${event.vehicleNumber} | Location: ${locationSegment} | Accuracy: ${accuracySegment}. Please contact her or call 112 immediately.`;
}

export function buildDuressAlertBody(event: SosEventRecord): string {
  const mapsLink = formatGoogleMapsLink(event.location);
  const locationSegment =
    event.location.status === "outdated" ? `${mapsLink} (Outdated)` : mapsLink;

  return `SECRET SOS: ${event.riderName} may be in danger. She may have been forced to cancel. Driver: ${event.driverName} | Vehicle: ${event.vehicleNumber} | Location: ${locationSegment}. Be careful when contacting her. Call 112.`;
}

export function createSosEvent(locationInput?: ArmLocationInput | null): SosEventRecord {
  const nowMs = Date.now();
  const armedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + SOS_WINDOW_MS).toISOString();
  const eventId = `sos_${randomUUID().slice(0, 8)}`;

  const event: SosEventRecord = {
    eventId,
    riderName: DEMO_RIDER_NAME,
    driverName: DEMO_DRIVER_NAME,
    vehicleNumber: DEMO_VEHICLE_NUMBER,
    location: sanitizeLocation(locationInput),
    armedAt,
    expiresAt,
    status: "armed",
    cancelledAt: null,
    escalatedAt: null,
    acknowledgedAt: null,
    acknowledgedBy: null,
    whatsappBody: null,
    whatsappResult: null,
  };

  getSosStore().set(eventId, event);
  return event;
}

export function getSosEvent(eventId: string): SosEventRecord | undefined {
  return getSosStore().get(eventId);
}

export function getOrRecoverSosEvent(
  eventId: string,
  fallbackContext?: FallbackContextInput | null
): SosEventRecord | undefined {
  const existing = getSosStore().get(eventId);
  if (existing) {
    return existing;
  }

  if (!fallbackContext) {
    return undefined;
  }

  const nowMs = Date.now();
  const recovered: SosEventRecord = {
    eventId,
    riderName: DEMO_RIDER_NAME,
    driverName: DEMO_DRIVER_NAME,
    vehicleNumber: DEMO_VEHICLE_NUMBER,
    location: sanitizeLocation(fallbackContext.location),
    armedAt: fallbackContext.armedAt || new Date(nowMs - SOS_WINDOW_MS).toISOString(),
    expiresAt: fallbackContext.expiresAt || new Date(nowMs).toISOString(),
    status: "armed",
    cancelledAt: null,
    escalatedAt: null,
    acknowledgedAt: null,
    acknowledgedBy: null,
    whatsappBody: null,
    whatsappResult: null,
    reconstructedFromFallback: true,
  };

  getSosStore().set(eventId, recovered);
  return recovered;
}

export function updateSosEvent(event: SosEventRecord): SosEventRecord {
  getSosStore().set(event.eventId, event);
  return event;
}
