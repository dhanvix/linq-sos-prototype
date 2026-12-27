"use client";

import { useEffect } from "react";
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Delete,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  Radio,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  WifiOff,
  XCircle,
} from "lucide-react";
import type {
  DeliveryBadgeStatus,
  LocationSnapshot,
  MediaUploadItem,
  OfflineQueuedAlert,
  SosPhase,
} from "./types";

interface RiderPhoneColumnProps {
  phase: SosPhase;
  location: LocationSnapshot;
  simulateOffline: boolean;
  remainingMs: number;
  pinInput: string;
  pinError: string | null;
  isSubmittingPin: boolean;
  deliveryStatus: DeliveryBadgeStatus;
  deliveryDetail: string | null;
  deliverySid: string | null;
  offlineQueue: OfflineQueuedAlert[];
  mediaQueue: MediaUploadItem[];
  mediaSkippedForDuress: boolean;
  onTriggerSos: () => void;
  onPinDigit: (digit: string) => void;
  onPinBackspace: () => void;
  onPinClear: () => void;
  onSubmitPin: (overridePin?: string) => void;
  onReArmFromCancelled: () => void;
}

const DELIVERY_BADGE_CLASSES: Record<DeliveryBadgeStatus, string> = {
  Idle: "bg-slate-100 text-slate-700 border-slate-300",
  Sending: "bg-blue-50 text-blue-700 border-blue-300",
  Sent: "bg-emerald-50 text-emerald-700 border-emerald-300",
  Failed: "bg-red-50 text-red-700 border-red-300",
};

export function RiderPhoneColumn({
  phase,
  location,
  simulateOffline,
  remainingMs,
  pinInput,
  pinError,
  isSubmittingPin,
  deliveryStatus,
  deliveryDetail,
  deliverySid,
  offlineQueue,
  mediaQueue,
  mediaSkippedForDuress,
  onTriggerSos,
  onPinDigit,
  onPinBackspace,
  onPinClear,
  onSubmitPin,
  onReArmFromCancelled,
}: RiderPhoneColumnProps) {
  const secondsLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const progressRatio = Math.max(0, Math.min(1, remainingMs / 10000));
  const ringCircumference = 2 * Math.PI * 44;
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  const call112Highlighted =
    phase === "offline_queued" ||
    deliveryStatus === "Failed" ||
    phase === "escalated";

  // Allow keyboard PIN entry when SOS is armed
  useEffect(() => {
    if (phase !== "armed" || isSubmittingPin) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        onPinDigit(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        onPinBackspace();
      } else if (event.key === "Escape") {
        event.preventDefault();
        onPinClear();
      } else if (event.key === "Enter" && pinInput.length === 4) {
        event.preventDefault();
        onSubmitPin();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, isSubmittingPin, pinInput, onPinDigit, onPinBackspace, onPinClear, onSubmitPin]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Column 1 • Mobile Client
          </span>
          <h2 className="text-lg font-bold text-slate-900">Rider Phone (Priya)</h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${DELIVERY_BADGE_CLASSES[deliveryStatus]}`}
          data-testid="delivery-status-badge"
        >
          {deliveryStatus === "Sending" && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          )}
          {deliveryStatus === "Sent" && <CheckCircle2 className="h-3.5 w-3.5" />}
          {deliveryStatus === "Failed" && <XCircle className="h-3.5 w-3.5" />}
          {deliveryStatus === "Idle" && <Radio className="h-3.5 w-3.5" />}
          Alert: {deliveryStatus}
        </span>
      </div>

      {/* Mobile Phone Frame */}
      <div className="mx-auto flex w-full max-w-[390px] flex-col overflow-hidden rounded-[2rem] border-[6px] border-slate-900 bg-white shadow-xl">
        {/* Status Bar */}
        <div className="flex items-center justify-between bg-slate-900 px-5 py-2 text-[11px] font-medium text-slate-200">
          <span>LinQ Ride Safety</span>
          <div className="flex items-center gap-2">
            {simulateOffline ? (
              <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                <WifiOff className="h-3 w-3" />
                No Data
              </span>
            ) : (
              <span className="text-emerald-400">5G Online</span>
            )}
          </div>
        </div>

        {/* Phone Body */}
        <div className="flex flex-1 flex-col gap-3.5 p-4">
          {/* Active Ride Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Car className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      Driver: Ramesh
                    </p>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Active Ride
                    </span>
                  </div>
                  <p className="font-mono text-xs font-semibold text-slate-600">
                    Vehicle: TS09 AB 1234
                  </p>
                </div>
              </div>
              <span className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                Rider: Priya
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-200/80">
              <div className="flex min-w-0 items-center gap-2">
                <MapPin
                  className={`h-4 w-4 shrink-0 ${
                    location.status === "live"
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }`}
                />
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] font-medium text-slate-800">
                    {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {location.label} (±{Math.round(location.accuracy)}m)
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  location.status === "live"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                }`}
              >
                {location.status === "live" ? "Live GPS" : "Outdated"}
              </span>
            </div>
          </div>

          {/* Phase: IDLE */}
          {phase === "idle" && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-slate-50 px-4 py-6 text-center">
              <div className="relative flex items-center justify-center">
                <span className="absolute h-36 w-36 rounded-full bg-red-500/20 animate-pulse-ring" />
                <button
                  type="button"
                  onClick={onTriggerSos}
                  className="relative flex h-32 w-32 flex-col items-center justify-center rounded-full bg-gradient-to-b from-red-500 to-red-700 text-white shadow-lg shadow-red-600/35 ring-4 ring-red-100 transition hover:from-red-600 hover:to-red-800 active:scale-95"
                >
                  <ShieldAlert className="mb-1 h-8 w-8" />
                  <span className="text-2xl font-black tracking-wider">SOS</span>
                  <span className="text-[10px] font-semibold uppercase tracking-widest opacity-90">
                    Tap to Arm
                  </span>
                </button>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-600">
                Arms a <span className="font-bold text-slate-900">10-second</span>{" "}
                grace window before sending a real WhatsApp emergency alert.
              </p>
              {simulateOffline && (
                <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  Offline simulation ON — tap will queue locally
                </div>
              )}
            </div>
          )}

          {/* Phase: ARMED (Countdown + PIN Pad) */}
          {phase === "armed" && (
            <div className="flex flex-col gap-3 rounded-2xl border-2 border-red-300 bg-red-50/70 p-3.5">
              {/* Countdown Header */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-red-200">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-red-600">
                    SOS Armed — Sending Soon
                  </p>
                  <p className="text-xs text-slate-600">
                    Enter PIN to cancel before timer hits 0
                  </p>
                </div>
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <svg className="h-16 w-16 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="#fee2e2"
                      strokeWidth="8"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="#dc2626"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-[stroke-dashoffset] duration-100 linear"
                    />
                  </svg>
                  <span className="absolute font-mono text-lg font-black text-red-700">
                    {secondsLeft}s
                  </span>
                </div>
              </div>

              {/* PIN Dots */}
              <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <Lock className="h-3 w-3" />
                    Enter 4-Digit PIN
                  </span>
                  {pinError && (
                    <span className="text-[11px] font-semibold text-red-600">
                      {pinError}
                    </span>
                  )}
                </div>

                <div className="mb-3 flex justify-center gap-3">
                  {[0, 1, 2, 3].map((idx) => {
                    const filled = idx < pinInput.length;
                    return (
                      <div
                        key={idx}
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 font-mono text-lg font-bold transition ${
                          filled
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-400"
                        }`}
                      >
                        {filled ? "•" : ""}
                      </div>
                    );
                  })}
                </div>

                {/* Numeric Keypad */}
                <div className="grid grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={isSubmittingPin}
                      onClick={() => onPinDigit(digit)}
                      className="rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-base font-bold text-slate-900 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={isSubmittingPin}
                    onClick={onPinClear}
                    className="rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 active:scale-95 disabled:opacity-50"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingPin}
                    onClick={() => onPinDigit("0")}
                    className="rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-base font-bold text-slate-900 transition hover:bg-slate-100 active:scale-95 disabled:opacity-50"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingPin}
                    onClick={onPinBackspace}
                    aria-label="Backspace"
                    className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-slate-700 transition hover:bg-slate-200 active:scale-95 disabled:opacity-50"
                  >
                    <Delete className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <button
                    type="button"
                    disabled={isSubmittingPin}
                    onClick={() => onSubmitPin("1234")}
                    className="rounded-md bg-emerald-50 px-2 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    1234 = Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingPin}
                    onClick={() => onSubmitPin("9999")}
                    className="rounded-md bg-purple-50 px-2 py-1 font-semibold text-purple-800 hover:bg-purple-100"
                  >
                    9999 = Duress PIN
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Phase: CANCELLED_SAFE or CANCELLED_DURESS_STEALTH (Identical calm screen on phone!) */}
          {(phase === "cancelled_safe" ||
            phase === "cancelled_duress_stealth") && (
            <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-2.5 text-base font-bold text-slate-900">
                SOS Cancelled
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Your ride continues normally. No alert screen is active on your
                phone.
              </p>
              <button
                type="button"
                onClick={onReArmFromCancelled}
                className="mt-4 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                Return to Ride Screen
              </button>
            </div>
          )}

          {/* Phase: ESCALATED */}
          {phase === "escalated" && (
            <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-red-500 bg-red-50 p-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-red-900">
                    SOS Alert Triggered
                  </p>
                  <p className="text-xs text-red-800">
                    {deliveryStatus === "Sending" &&
                      "Sending WhatsApp alert to emergency contact..."}
                    {deliveryStatus === "Sent" &&
                      "WhatsApp alert delivered. Help is being notified."}
                    {deliveryStatus === "Failed" &&
                      "WhatsApp alert failed — use Call 112 immediately."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Phase: OFFLINE_QUEUED */}
          {phase === "offline_queued" && (
            <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-amber-500 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white">
                  <WifiOff className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-amber-950">
                    Alert not sent — no connection
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    {offlineQueue.length} SOS alert queued locally on device.
                    Toggle internet back on to auto-send, or call 112 now.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Prominent Call 112 Button (tel:112) */}
          <a
            href="tel:112"
            className={`flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-extrabold transition ${
              call112Highlighted
                ? "bg-red-600 text-white shadow-lg shadow-red-600/40 ring-4 ring-amber-400 hover:bg-red-700"
                : "bg-slate-900 text-white shadow-sm hover:bg-slate-800"
            }`}
          >
            <PhoneCall className="h-4 w-4" />
            <span>Call 112 (Emergency)</span>
            {phase === "offline_queued" && (
              <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-black uppercase text-slate-950">
                No Data Needed
              </span>
            )}
          </a>
        </div>
      </div>

      {/* Honest Delivery Result + Background Media Upload Queue Card */}
      <div className="mx-auto flex w-full max-w-[390px] flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Honest Delivery Status
            </p>
            <p className="mt-0.5 text-xs text-slate-700">
              {deliveryDetail ||
                "Ready. No WhatsApp messages have been sent yet."}
            </p>
            {deliverySid && (
              <p className="mt-1 font-mono text-[11px] text-emerald-700">
                Twilio SID: {deliverySid}
              </p>
            )}
          </div>
          <span
            className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${DELIVERY_BADGE_CLASSES[deliveryStatus]}`}
          >
            {deliveryStatus}
          </span>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <UploadCloud className="h-4 w-4 text-slate-500" />
              Background Media Upload Queue
            </span>
            {mediaSkippedForDuress && (
              <span className="rounded bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                Skipped (Duress PIN)
              </span>
            )}
          </div>

          {mediaSkippedForDuress ? (
            <div className="rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 text-xs text-purple-900">
              Stealth mode active: background audio/camera upload queue was{" "}
              <span className="font-semibold">intentionally skipped</span> so
              the device shows zero suspicious activity.
            </div>
          ) : mediaQueue.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Standby — encrypted audio &amp; telemetry upload starts
              automatically after the standard SOS alert fires.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {mediaQueue.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-800">
                      {item.filename}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {item.status === "uploaded"
                        ? "Uploaded"
                        : item.status === "paused_offline"
                          ? "Paused (Offline)"
                          : `${item.progress}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.status === "uploaded"
                          ? "bg-emerald-500"
                          : item.status === "paused_offline"
                            ? "bg-amber-500"
                            : "bg-blue-600"
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {offlineQueue.length > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              {offlineQueue.length} local queued alert waiting for internet
              reconnect.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
