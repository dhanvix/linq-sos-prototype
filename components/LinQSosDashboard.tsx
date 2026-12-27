"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  MapPinOff,
  RotateCcw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import { FamilyWhatsAppColumn } from "./FamilyWhatsAppColumn";
import { RiderPhoneColumn } from "./RiderPhoneColumn";
import { SafetyOpsLogColumn } from "./SafetyOpsLogColumn";
import type {
  DeliveryBadgeStatus,
  EnvConfigSummary,
  LocationSnapshot,
  MediaUploadItem,
  OfflineQueuedAlert,
  OpsLogEntry,
  SosPhase,
  WhatsAppPreviewState,
} from "./types";

const GACHIBOWLI_FALLBACK: LocationSnapshot = {
  lat: 17.4401,
  lng: 78.3489,
  accuracy: 850,
  status: "outdated",
  source: "fallback_gachibowli",
  label: "Gachibowli, Hyderabad (Last-known pin)",
};

const INITIAL_PREVIEW: WhatsAppPreviewState = {
  mode: "waiting",
  body: null,
  deliveryStatus: "Idle",
  sid: null,
  twilioStatus: null,
  error: null,
  timestamp: null,
};

function nowTimestamp(): string {
  const d = new Date();
  return d.toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function makeLogId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialMediaItems(): MediaUploadItem[] {
  return [
    {
      id: "m1",
      filename: "cabin_audio_10s.m4a",
      sizeLabel: "248 KB",
      progress: 0,
      status: "queued",
    },
    {
      id: "m2",
      filename: "gps_telemetry_trail.json",
      sizeLabel: "14 KB",
      progress: 0,
      status: "queued",
    },
    {
      id: "m3",
      filename: "cam_frame_encrypted.jpg",
      sizeLabel: "412 KB",
      progress: 0,
      status: "queued",
    },
  ];
}

interface ActiveEventMeta {
  eventId: string;
  armedAt: string;
  expiresAt: string;
  location: LocationSnapshot;
}

export function LinQSosDashboard({
  configStatus,
}: {
  configStatus: EnvConfigSummary;
}) {
  const [phase, setPhase] = useState<SosPhase>("idle");
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [locationPermissionOff, setLocationPermissionOff] = useState(false);
  const [location, setLocation] = useState<LocationSnapshot>(
    GACHIBOWLI_FALLBACK
  );

  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(10_000);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isSubmittingPin, setIsSubmittingPin] = useState(false);

  const [deliveryStatus, setDeliveryStatus] =
    useState<DeliveryBadgeStatus>("Idle");
  const [deliveryDetail, setDeliveryDetail] = useState<string | null>(null);
  const [deliverySid, setDeliverySid] = useState<string | null>(null);

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedAlert[]>([]);
  const [mediaQueue, setMediaQueue] = useState<MediaUploadItem[]>([]);
  const [mediaSkippedForDuress, setMediaSkippedForDuress] = useState(false);

  const [acknowledgedAt, setAcknowledgedAt] = useState<string | null>(null);
  const [isAcknowledging, setIsAcknowledging] = useState(false);

  const [whatsappPreview, setWhatsappPreview] =
    useState<WhatsAppPreviewState>(INITIAL_PREVIEW);

  const [logs, setLogs] = useState<OpsLogEntry[]>(() => [
    {
      id: "boot-1",
      timestamp: nowTimestamp(),
      source: "SYSTEM",
      httpStatus: "SYS",
      level: "info",
      summary:
        "LinQ SOS Prototype initialized. Active ride: Priya • Driver Ramesh • TS09 AB 1234.",
      detail: configStatus.configured
        ? `Twilio WhatsApp env configured (${configStatus.toMasked ?? "demo contact"}).`
        : `Missing env vars: ${configStatus.missingVars.join(", ")}`,
    },
  ]);

  // Refs to prevent stale closures in timers / async handlers
  const simulateOfflineRef = useRef(simulateOffline);
  simulateOfflineRef.current = simulateOffline;

  const locationRef = useRef(location);
  locationRef.current = location;

  const activeEventRef = useRef<ActiveEventMeta | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const escalationTriggeredRef = useRef(false);
  const pinRef = useRef("");
  const isFlushingRef = useRef(false);

  const appendLog = useCallback((entry: Omit<OpsLogEntry, "id" | "timestamp">) => {
    setLogs((prev) => [
      {
        ...entry,
        id: makeLogId(),
        timestamp: nowTimestamp(),
      },
      ...prev,
    ]);
  }, []);

  const stopCountdownTimer = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const stopMediaTimer = useCallback(() => {
    if (mediaTimerRef.current) {
      clearInterval(mediaTimerRef.current);
      mediaTimerRef.current = null;
    }
  }, []);

  const startMediaUploadQueue = useCallback(() => {
    stopMediaTimer();
    setMediaSkippedForDuress(false);
    setMediaQueue(createInitialMediaItems());

    mediaTimerRef.current = setInterval(() => {
      setMediaQueue((prev) => {
        if (prev.length === 0) return prev;

        const isOffline = simulateOfflineRef.current;
        let allDone = true;

        const next = prev.map((item, idx) => {
          if (item.status === "uploaded") {
            return item;
          }
          allDone = false;

          if (isOffline) {
            return {
              ...item,
              status: "paused_offline" as const,
            };
          }

          // Stagger uploads slightly so items progress sequentially/overlapping
          const prevComplete = idx === 0 || prev[idx - 1].progress >= 65;
          if (!prevComplete) {
            return { ...item, status: "queued" as const };
          }

          const step = idx === 1 ? 35 : 18;
          const nextProgress = Math.min(100, item.progress + step);
          return {
            ...item,
            progress: nextProgress,
            status:
              nextProgress >= 100
                ? ("uploaded" as const)
                : ("uploading" as const),
          };
        });

        if (allDone) {
          stopMediaTimer();
        }
        return next;
      });
    }, 350);
  }, [stopMediaTimer]);

  const acquireLocation = useCallback(
    (forceOutdated: boolean) => {
      if (forceOutdated) {
        setLocation({ ...GACHIBOWLI_FALLBACK });
        appendLog({
          source: "CLIENT/GPS",
          httpStatus: "GPS",
          level: "warn",
          summary:
            "Location Permission Off — using last-known Gachibowli pin (labeled Outdated).",
          detail: "17.440100, 78.348900 (±850m) [Outdated]",
        });
        return;
      }

      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setLocation({ ...GACHIBOWLI_FALLBACK });
        appendLog({
          source: "CLIENT/GPS",
          httpStatus: "GPS",
          level: "warn",
          summary:
            "Browser Geolocation API unavailable — falling back to Outdated Gachibowli pin.",
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const liveLoc: LocationSnapshot = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 20),
            status: "live",
            source: "browser_gps",
            label: "Live Browser GPS",
          };
          setLocation(liveLoc);
          appendLog({
            source: "CLIENT/GPS",
            httpStatus: "GPS",
            level: "success",
            summary: `Live GPS locked (±${liveLoc.accuracy}m).`,
            detail: `${liveLoc.lat}, ${liveLoc.lng}`,
          });
        },
        (err) => {
          setLocation({ ...GACHIBOWLI_FALLBACK });
          appendLog({
            source: "CLIENT/GPS",
            httpStatus: "GPS",
            level: "warn",
            summary: `Geolocation denied/unavailable (${err.message}) — labeled Outdated (Gachibowli pin).`,
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 4000,
          maximumAge: 15_000,
        }
      );
    },
    [appendLog]
  );

  // Initial geolocation probe
  useEffect(() => {
    acquireLocation(false);
    return () => {
      stopCountdownTimer();
      stopMediaTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const executeEscalateRequest = useCallback(
    async (meta: ActiveEventMeta) => {
      setPhase("escalated");
      setDeliveryStatus("Sending");
      setDeliveryDetail("Calling POST /api/sos/escalate...");
      setDeliverySid(null);

      try {
        const res = await fetch("/api/sos/escalate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: meta.eventId,
            fallbackContext: {
              armedAt: meta.armedAt,
              expiresAt: meta.expiresAt,
              location: {
                lat: meta.location.lat,
                lng: meta.location.lng,
                accuracy: meta.location.accuracy,
                locationStatus: meta.location.status,
                locationPermissionDenied: meta.location.status === "outdated",
              },
            },
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          sid?: string | null;
          status?: string;
          twilioStatus?: string;
          error?: string | null;
          whatsappBody?: string | null;
        };

        const sentOk = Boolean(res.ok && data.ok);
        const honestStatus: DeliveryBadgeStatus = sentOk ? "Sent" : "Failed";

        setDeliveryStatus(honestStatus);
        setDeliverySid(data.sid ?? null);
        setDeliveryDetail(
          sentOk
            ? `WhatsApp alert sent via Twilio (${data.twilioStatus || "queued"}).`
            : data.error || `Escalate failed with HTTP ${res.status}`
        );

        setWhatsappPreview({
          mode: "standard_sos",
          body: data.whatsappBody ?? null,
          deliveryStatus: honestStatus,
          sid: data.sid ?? null,
          twilioStatus: data.twilioStatus ?? null,
          error: data.error ?? (sentOk ? null : `HTTP ${res.status}`),
          timestamp: nowTimestamp(),
        });

        appendLog({
          source: "POST /api/sos/escalate",
          httpStatus: res.status,
          level: sentOk ? "success" : "error",
          summary: sentOk
            ? "Standard SOS WhatsApp alert dispatched via Twilio."
            : `Standard SOS escalation failed: ${data.error || `HTTP ${res.status}`}`,
          sid: data.sid ?? null,
          detail: data.whatsappBody ?? null,
        });

        startMediaUploadQueue();
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Network error calling escalate";
        setDeliveryStatus("Failed");
        setDeliveryDetail(msg);
        setWhatsappPreview({
          mode: "standard_sos",
          body: null,
          deliveryStatus: "Failed",
          sid: null,
          twilioStatus: null,
          error: msg,
          timestamp: nowTimestamp(),
        });
        appendLog({
          source: "POST /api/sos/escalate",
          httpStatus: "OFFLINE",
          level: "error",
          summary: `Network failure during escalation: ${msg}`,
        });
        startMediaUploadQueue();
      }
    },
    [appendLog, startMediaUploadQueue]
  );

  // Flush locally queued SOS alerts when offline toggle turns OFF
  const flushOfflineQueue = useCallback(
    async (itemsToFlush: OfflineQueuedAlert[]) => {
      if (isFlushingRef.current || itemsToFlush.length === 0) return;
      isFlushingRef.current = true;

      appendLog({
        source: "CLIENT/SYNC",
        httpStatus: "SYS",
        level: "info",
        summary: `Connection restored — flushing ${itemsToFlush.length} locally queued SOS alert(s).`,
      });

      setDeliveryStatus("Sending");
      setDeliveryDetail("Connection restored — dispatching queued SOS...");

      for (const item of itemsToFlush) {
        if (simulateOfflineRef.current) {
          // Went offline again before flush completed
          setOfflineQueue((prev) => [...prev, item]);
          continue;
        }

        try {
          let targetEventId = item.eventId;
          let armedAt = item.armedAt;
          let expiresAt = item.expiresAt;

          if (!targetEventId) {
            const armRes = await fetch("/api/sos/arm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                lat: item.location.lat,
                lng: item.location.lng,
                accuracy: item.location.accuracy,
                locationStatus: item.location.status,
                locationPermissionDenied: item.location.status === "outdated",
              }),
            });

            const armData = (await armRes.json().catch(() => ({}))) as {
              ok?: boolean;
              eventId?: string;
              armedAt?: string;
              expiresAt?: string;
              error?: string;
            };

            appendLog({
              source: "POST /api/sos/arm",
              httpStatus: armRes.status,
              level: armRes.ok ? "info" : "error",
              summary: armRes.ok
                ? `Synced queued SOS event (${armData.eventId}) after reconnect.`
                : `Failed to sync queued SOS arm: ${armData.error || armRes.status}`,
            });

            if (!armRes.ok || !armData.eventId) {
              setDeliveryStatus("Failed");
              setDeliveryDetail(
                armData.error || `Sync arm failed (HTTP ${armRes.status})`
              );
              continue;
            }

            targetEventId = armData.eventId;
            armedAt = armData.armedAt || armedAt;
            expiresAt = armData.expiresAt || expiresAt;
            setActiveEventId(targetEventId);
          }

          const meta: ActiveEventMeta = {
            eventId: targetEventId,
            armedAt,
            expiresAt,
            location: item.location,
          };
          activeEventRef.current = meta;
          await executeEscalateRequest(meta);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Sync failed";
          setDeliveryStatus("Failed");
          setDeliveryDetail(msg);
          appendLog({
            source: "CLIENT/SYNC",
            httpStatus: "OFFLINE",
            level: "error",
            summary: `Failed to flush queued SOS: ${msg}`,
          });
        }
      }

      isFlushingRef.current = false;
    },
    [appendLog, executeEscalateRequest]
  );

  const handleToggleOffline = () => {
    const nextOffline = !simulateOffline;
    setSimulateOffline(nextOffline);
    simulateOfflineRef.current = nextOffline;

    if (nextOffline) {
      appendLog({
        source: "CLIENT/OFFLINE",
        httpStatus: "OFFLINE",
        level: "warn",
        summary: "Test toggle enabled: Simulate No Internet at Tap = ON.",
      });
    } else {
      appendLog({
        source: "CLIENT/OFFLINE",
        httpStatus: "SYS",
        level: "info",
        summary: "Test toggle disabled: Internet connection simulated ONLINE.",
      });
      if (offlineQueue.length > 0) {
        const queuedSnapshot = [...offlineQueue];
        setOfflineQueue([]);
        void flushOfflineQueue(queuedSnapshot);
      }
    }
  };

  const handleToggleLocationPermissionOff = () => {
    const nextOff = !locationPermissionOff;
    setLocationPermissionOff(nextOff);
    acquireLocation(nextOff);
  };

  const handleTriggerSos = async () => {
    const currentLocation = locationRef.current;

    // Simulate No Internet at Tap
    if (simulateOfflineRef.current) {
      const nowIso = new Date().toISOString();
      const queuedItem: OfflineQueuedAlert = {
        id: makeLogId(),
        queuedAt: nowIso,
        eventId: null,
        kind: "standard",
        armedAt: nowIso,
        expiresAt: new Date(Date.now() + 10_000).toISOString(),
        location: currentLocation,
      };
      setOfflineQueue((prev) => [...prev, queuedItem]);
      setPhase("offline_queued");
      setDeliveryStatus("Failed");
      setDeliverySid(null);
      setDeliveryDetail("Alert not sent — no connection");
      setWhatsappPreview({
        mode: "offline_queued",
        body: null,
        deliveryStatus: "Failed",
        sid: null,
        twilioStatus: null,
        error: "Alert not sent — no connection",
        timestamp: nowTimestamp(),
      });
      appendLog({
        source: "CLIENT/OFFLINE",
        httpStatus: "OFFLINE",
        level: "error",
        summary:
          "Alert not sent — no connection. SOS queued locally and Call 112 highlighted.",
        detail: `Queued location: ${currentLocation.lat}, ${currentLocation.lng} (${currentLocation.status})`,
      });
      return;
    }

    stopCountdownTimer();
    stopMediaTimer();
    setMediaQueue([]);
    setMediaSkippedForDuress(false);
    setAcknowledgedAt(null);
    setPinInput("");
    pinRef.current = "";
    setPinError(null);
    escalationTriggeredRef.current = false;
    setDeliveryStatus("Idle");
    setDeliverySid(null);
    setDeliveryDetail("10-second countdown running. Enter PIN to cancel.");
    setWhatsappPreview(INITIAL_PREVIEW);

    try {
      const res = await fetch("/api/sos/arm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: currentLocation.lat,
          lng: currentLocation.lng,
          accuracy: currentLocation.accuracy,
          locationStatus: currentLocation.status,
          locationPermissionDenied: currentLocation.status === "outdated",
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        eventId?: string;
        armedAt?: string;
        expiresAt?: string;
        location?: LocationSnapshot;
        error?: string;
      };

      if (!res.ok || !data.eventId || !data.expiresAt) {
        appendLog({
          source: "POST /api/sos/arm",
          httpStatus: res.status,
          level: "error",
          summary: `Failed to arm SOS: ${data.error || `HTTP ${res.status}`}`,
        });
        setDeliveryStatus("Failed");
        setDeliveryDetail(data.error || "Failed to arm SOS on server.");
        return;
      }

      const eventMeta: ActiveEventMeta = {
        eventId: data.eventId,
        armedAt: data.armedAt || new Date().toISOString(),
        expiresAt: data.expiresAt,
        location: data.location || currentLocation,
      };
      activeEventRef.current = eventMeta;
      setActiveEventId(data.eventId);
      setPhase("armed");

      const expiresMs = new Date(data.expiresAt).getTime();
      setRemainingMs(Math.max(0, expiresMs - Date.now()));

      appendLog({
        source: "POST /api/sos/arm",
        httpStatus: res.status,
        level: "warn",
        summary: `SOS Armed (${data.eventId}). 10s countdown started.`,
        detail: `Location: ${eventMeta.location.lat}, ${eventMeta.location.lng} (±${eventMeta.location.accuracy}m • ${eventMeta.location.status.toUpperCase()})`,
      });

      countdownTimerRef.current = setInterval(() => {
        const left = expiresMs - Date.now();
        if (left > 0) {
          setRemainingMs(left);
          return;
        }

        setRemainingMs(0);
        if (escalationTriggeredRef.current) return;
        escalationTriggeredRef.current = true;
        stopCountdownTimer();

        if (simulateOfflineRef.current) {
          const queuedEscalation: OfflineQueuedAlert = {
            id: makeLogId(),
            queuedAt: new Date().toISOString(),
            eventId: eventMeta.eventId,
            kind: "standard",
            armedAt: eventMeta.armedAt,
            expiresAt: eventMeta.expiresAt,
            location: eventMeta.location,
          };
          setOfflineQueue((prev) => [...prev, queuedEscalation]);
          setPhase("offline_queued");
          setDeliveryStatus("Failed");
          setDeliveryDetail("Alert not sent — no connection");
          setWhatsappPreview({
            mode: "offline_queued",
            body: null,
            deliveryStatus: "Failed",
            sid: null,
            twilioStatus: null,
            error: "Alert not sent — no connection",
            timestamp: nowTimestamp(),
          });
          appendLog({
            source: "CLIENT/OFFLINE",
            httpStatus: "OFFLINE",
            level: "error",
            summary:
              "Timer expired while offline — Alert not sent — no connection. Queued locally.",
          });
          return;
        }

        void executeEscalateRequest(eventMeta);
      }, 100);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      setDeliveryStatus("Failed");
      setDeliveryDetail(`Alert not sent — ${msg}`);
      appendLog({
        source: "POST /api/sos/arm",
        httpStatus: "OFFLINE",
        level: "error",
        summary: `Failed to reach /api/sos/arm: ${msg}`,
      });
    }
  };

  const submitPin = useCallback(
    async (pinToSubmit: string) => {
      const eventMeta = activeEventRef.current;
      if (!eventMeta || isSubmittingPin) return;

      if (simulateOfflineRef.current) {
        setPinError("Offline — cannot verify PIN with server");
        appendLog({
          source: "POST /api/sos/cancel",
          httpStatus: "OFFLINE",
          level: "warn",
          summary: "PIN verification blocked while offline simulation is active.",
        });
        return;
      }

      setIsSubmittingPin(true);
      setPinError(null);

      try {
        const res = await fetch("/api/sos/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: eventMeta.eventId,
            pin: pinToSubmit,
            fallbackContext: {
              armedAt: eventMeta.armedAt,
              expiresAt: eventMeta.expiresAt,
              location: {
                lat: eventMeta.location.lat,
                lng: eventMeta.location.lng,
                accuracy: eventMeta.location.accuracy,
                locationStatus: eventMeta.location.status,
                locationPermissionDenied: eventMeta.location.status === "outdated",
              },
            },
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          status?: string;
          deliveryStatus?: string;
          sid?: string | null;
          twilioStatus?: string | null;
          error?: string | null;
          whatsappBody?: string | null;
          message?: string;
        };

        if (data.status === "cancelled" && res.ok) {
          escalationTriggeredRef.current = true;
          stopCountdownTimer();
          setPhase("cancelled_safe");
          setDeliveryStatus("Idle");
          setDeliverySid(null);
          setDeliveryDetail("Cancelled safely with PIN 1234 — no alert sent.");
          setWhatsappPreview({
            mode: "cancelled",
            body: null,
            deliveryStatus: "Idle",
            sid: null,
            twilioStatus: null,
            error: null,
            timestamp: nowTimestamp(),
          });
          appendLog({
            source: "POST /api/sos/cancel",
            httpStatus: res.status,
            level: "success",
            summary: "Safety PIN (1234) accepted — SOS cancelled. Zero WhatsApp sent.",
          });
        } else if (data.status === "duress_escalated") {
          escalationTriggeredRef.current = true;
          stopCountdownTimer();
          // Phone shows calm "SOS Cancelled" screen, while backend secretly sent SECRET SOS
          setPhase("cancelled_duress_stealth");
          setMediaQueue([]);
          setMediaSkippedForDuress(true);

          const sentOk = Boolean(res.ok && data.ok);
          const honestStatus: DeliveryBadgeStatus = sentOk ? "Sent" : "Failed";

          setDeliveryStatus(honestStatus);
          setDeliverySid(data.sid ?? null);
          setDeliveryDetail(
            sentOk
              ? `Secret Duress SOS sent via Twilio (${data.twilioStatus || "queued"}).`
              : data.error || `Duress WhatsApp failed (HTTP ${res.status})`
          );

          setWhatsappPreview({
            mode: "duress_sos",
            body: data.whatsappBody ?? null,
            deliveryStatus: honestStatus,
            sid: data.sid ?? null,
            twilioStatus: data.twilioStatus ?? null,
            error: data.error ?? (sentOk ? null : `HTTP ${res.status}`),
            timestamp: nowTimestamp(),
          });

          appendLog({
            source: "POST /api/sos/cancel",
            httpStatus: res.status,
            level: sentOk ? "warn" : "error",
            summary: sentOk
              ? "DURESS PIN (9999) — Phone disguised as cancelled; SECRET SOS sent via Twilio. Media upload skipped."
              : `DURESS PIN (9999) — Secret SOS attempt failed: ${data.error || res.status}`,
            sid: data.sid ?? null,
            detail: data.whatsappBody ?? null,
          });
        } else {
          // Wrong PIN or already escalated
          setPinError(data.error || "Incorrect PIN");
          pinRef.current = "";
          setPinInput("");
          appendLog({
            source: "POST /api/sos/cancel",
            httpStatus: res.status,
            level: "warn",
            summary: `PIN rejected: ${data.error || `HTTP ${res.status}`}`,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Network error";
        setPinError("Network error verifying PIN");
        appendLog({
          source: "POST /api/sos/cancel",
          httpStatus: "OFFLINE",
          level: "error",
          summary: `Error calling /api/sos/cancel: ${msg}`,
        });
      } finally {
        setIsSubmittingPin(false);
      }
    },
    [appendLog, isSubmittingPin, stopCountdownTimer]
  );

  const handlePinDigit = useCallback(
    (digit: string) => {
      if (isSubmittingPin) return;
      const next = (pinRef.current + digit).slice(0, 4);
      pinRef.current = next;
      setPinInput(next);
      setPinError(null);
      if (next.length === 4) {
        void submitPin(next);
      }
    },
    [isSubmittingPin, submitPin]
  );

  const handlePinBackspace = useCallback(() => {
    if (isSubmittingPin) return;
    const next = pinRef.current.slice(0, -1);
    pinRef.current = next;
    setPinInput(next);
  }, [isSubmittingPin]);

  const handlePinClear = useCallback(() => {
    if (isSubmittingPin) return;
    pinRef.current = "";
    setPinInput("");
    setPinError(null);
  }, [isSubmittingPin]);

  const handleSubmitPin = useCallback(
    (overridePin?: string) => {
      const target = overridePin ?? pinRef.current;
      if (target.length === 4) {
        pinRef.current = target;
        setPinInput(target);
        void submitPin(target);
      }
    },
    [submitPin]
  );

  const handleAcknowledge = async () => {
    const eventMeta = activeEventRef.current;
    if (!eventMeta || acknowledgedAt || isAcknowledging) return;

    setIsAcknowledging(true);
    try {
      const res = await fetch("/api/sos/acknowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: eventMeta.eventId,
          fallbackContext: {
            armedAt: eventMeta.armedAt,
            expiresAt: eventMeta.expiresAt,
            location: {
              lat: eventMeta.location.lat,
              lng: eventMeta.location.lng,
              accuracy: eventMeta.location.accuracy,
              locationStatus: eventMeta.location.status,
              locationPermissionDenied: eventMeta.location.status === "outdated",
            },
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        acknowledgedAt?: string;
        error?: string;
      };

      if (res.ok && data.ok && data.acknowledgedAt) {
        setAcknowledgedAt(data.acknowledgedAt);
        appendLog({
          source: "POST /api/sos/acknowledge",
          httpStatus: res.status,
          level: "success",
          summary: `Safety Ops Desk acknowledged incident ${eventMeta.eventId}.`,
        });
      } else {
        appendLog({
          source: "POST /api/sos/acknowledge",
          httpStatus: res.status,
          level: "error",
          summary: `Acknowledge failed: ${data.error || `HTTP ${res.status}`}`,
        });
      }
    } catch (err) {
      appendLog({
        source: "POST /api/sos/acknowledge",
        httpStatus: "OFFLINE",
        level: "error",
        summary: `Acknowledge failed: ${err instanceof Error ? err.message : "Network error"}`,
      });
    } finally {
      setIsAcknowledging(false);
    }
  };

  const handleReArmFromCancelled = () => {
    setPhase("idle");
    setPinInput("");
    pinRef.current = "";
    setPinError(null);
  };

  const handleResetDemo = () => {
    stopCountdownTimer();
    stopMediaTimer();
    escalationTriggeredRef.current = false;
    activeEventRef.current = null;
    pinRef.current = "";

    setPhase("idle");
    setActiveEventId(null);
    setRemainingMs(10_000);
    setPinInput("");
    setPinError(null);
    setIsSubmittingPin(false);
    setDeliveryStatus("Idle");
    setDeliveryDetail(null);
    setDeliverySid(null);
    setOfflineQueue([]);
    setMediaQueue([]);
    setMediaSkippedForDuress(false);
    setAcknowledgedAt(null);
    setWhatsappPreview(INITIAL_PREVIEW);

    setLogs([
      {
        id: makeLogId(),
        timestamp: nowTimestamp(),
        source: "SYSTEM",
        httpStatus: "SYS",
        level: "info",
        summary:
          "Demo reset. Rider Priya active ride ready for fresh SOS verification.",
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Disclaimer Banner */}
      <div className="border-b border-amber-300 bg-amber-400 px-4 py-2.5 text-center text-xs font-extrabold tracking-wide text-slate-950 sm:text-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Live Test Prototype — Sends real WhatsApp test alerts ONLY to the
            configured demo contact.
          </span>
        </div>
      </div>

      {/* Header & Test Toggles */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                LinQ SOS — Live Working Prototype
              </h1>
              <p className="text-xs text-slate-500">
                Server-side Next.js API + Twilio WhatsApp Sandbox • Rider:{" "}
                <span className="font-semibold text-slate-700">Priya</span> •
                Driver:{" "}
                <span className="font-semibold text-slate-700">Ramesh</span> (
                <span className="font-mono">TS09 AB 1234</span>)
              </p>
            </div>
          </div>

          {/* Test Toggles & Reset Demo */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={simulateOffline}
              onClick={handleToggleOffline}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                simulateOffline
                  ? "border-amber-500 bg-amber-100 text-amber-950 shadow-sm"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {simulateOffline ? (
                <WifiOff className="h-4 w-4 text-amber-700" />
              ) : (
                <Wifi className="h-4 w-4 text-emerald-600" />
              )}
              <span>Simulate No Internet at Tap</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                  simulateOffline
                    ? "bg-amber-600 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {simulateOffline ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={locationPermissionOff}
              onClick={handleToggleLocationPermissionOff}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                locationPermissionOff
                  ? "border-amber-500 bg-amber-100 text-amber-950 shadow-sm"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <MapPinOff
                className={`h-4 w-4 ${
                  locationPermissionOff ? "text-amber-700" : "text-slate-500"
                }`}
              />
              <span>Location Permission Off</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                  locationPermissionOff
                    ? "bg-amber-600 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {locationPermissionOff ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Layout */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <RiderPhoneColumn
            phase={phase}
            location={location}
            simulateOffline={simulateOffline}
            remainingMs={remainingMs}
            pinInput={pinInput}
            pinError={pinError}
            isSubmittingPin={isSubmittingPin}
            deliveryStatus={deliveryStatus}
            deliveryDetail={deliveryDetail}
            deliverySid={deliverySid}
            offlineQueue={offlineQueue}
            mediaQueue={mediaQueue}
            mediaSkippedForDuress={mediaSkippedForDuress}
            onTriggerSos={handleTriggerSos}
            onPinDigit={handlePinDigit}
            onPinBackspace={handlePinBackspace}
            onPinClear={handlePinClear}
            onSubmitPin={handleSubmitPin}
            onReArmFromCancelled={handleReArmFromCancelled}
          />

          <SafetyOpsLogColumn
            logs={logs}
            phase={phase}
            activeEventId={activeEventId}
            acknowledgedAt={acknowledgedAt}
            isAcknowledging={isAcknowledging}
            onAcknowledge={handleAcknowledge}
          />

          <FamilyWhatsAppColumn
            preview={whatsappPreview}
            configStatus={configStatus}
          />
        </div>
      </main>
    </div>
  );
}
