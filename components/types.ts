export type SosPhase =
  | "idle"
  | "armed"
  | "cancelled_safe"
  | "cancelled_duress_stealth"
  | "escalated"
  | "offline_queued";

export type DeliveryBadgeStatus = "Idle" | "Sending" | "Sent" | "Failed";

export interface LocationSnapshot {
  lat: number;
  lng: number;
  accuracy: number;
  status: "live" | "outdated";
  source: "browser_gps" | "fallback_gachibowli";
  label: string;
}

export interface MediaUploadItem {
  id: string;
  filename: string;
  sizeLabel: string;
  progress: number;
  status: "queued" | "uploading" | "uploaded" | "paused_offline";
}

export interface OpsLogEntry {
  id: string;
  timestamp: string;
  source: string;
  httpStatus: number | "OFFLINE" | "GPS" | "SYS";
  level: "info" | "success" | "warn" | "error";
  summary: string;
  sid?: string | null;
  detail?: string | null;
}

export interface WhatsAppPreviewState {
  mode:
    | "waiting"
    | "cancelled"
    | "standard_sos"
    | "duress_sos"
    | "offline_queued";
  body: string | null;
  deliveryStatus: DeliveryBadgeStatus;
  sid: string | null;
  twilioStatus: string | null;
  error: string | null;
  timestamp: string | null;
}

export interface OfflineQueuedAlert {
  id: string;
  queuedAt: string;
  eventId: string | null;
  kind: "standard" | "duress";
  armedAt: string;
  expiresAt: string;
  location: LocationSnapshot;
}

export interface EnvConfigSummary {
  configured: boolean;
  missingVars: string[];
  fromConfigured: boolean;
  toConfigured: boolean;
  toMasked: string | null;
}
