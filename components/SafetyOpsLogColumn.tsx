"use client";

import {
  CheckCircle2,
  ShieldCheck,
  Terminal,
  Loader2,
} from "lucide-react";
import type { OpsLogEntry, SosPhase } from "./types";

interface SafetyOpsLogColumnProps {
  logs: OpsLogEntry[];
  phase: SosPhase;
  activeEventId: string | null;
  acknowledgedAt: string | null;
  isAcknowledging: boolean;
  onAcknowledge: () => void;
}

const PHASE_LABEL: Record<SosPhase, { text: string; classes: string }> = {
  idle: {
    text: "STANDBY",
    classes: "bg-slate-800 text-slate-300 border-slate-700",
  },
  armed: {
    text: "ARMED (10S)",
    classes: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  cancelled_safe: {
    text: "CANCELLED (1234)",
    classes: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  cancelled_duress_stealth: {
    text: "DURESS ESCALATED (9999)",
    classes: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  },
  escalated: {
    text: "SOS ESCALATED",
    classes: "bg-red-500/20 text-red-300 border-red-500/40",
  },
  offline_queued: {
    text: "OFFLINE QUEUED",
    classes: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
};

function getHttpBadgeClasses(httpStatus: OpsLogEntry["httpStatus"]): string {
  if (httpStatus === "OFFLINE") {
    return "bg-amber-500/20 text-amber-300 border-amber-500/40";
  }
  if (httpStatus === "GPS" || httpStatus === "SYS") {
    return "bg-slate-800 text-slate-300 border-slate-700";
  }
  if (httpStatus >= 200 && httpStatus < 300) {
    return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
  }
  if (httpStatus >= 400 && httpStatus < 500) {
    return "bg-amber-500/20 text-amber-300 border-amber-500/40";
  }
  return "bg-red-500/20 text-red-300 border-red-500/40";
}

export function SafetyOpsLogColumn({
  logs,
  phase,
  activeEventId,
  acknowledgedAt,
  isAcknowledging,
  onAcknowledge,
}: SafetyOpsLogColumnProps) {
  const phaseBadge = PHASE_LABEL[phase];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Column 2 • Telemetry &amp; Audit
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Server / Safety Ops Log
          </h2>
        </div>
        {activeEventId && (
          <span className="rounded-md bg-slate-200 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700">
            {activeEventId}
          </span>
        )}
      </div>

      {/* Dark Console Panel */}
      <div className="flex min-h-[560px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xl">
        {/* Console Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-xs font-semibold text-slate-200">
              linq-safety-ops-stream
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${phaseBadge.classes}`}
            >
              {phaseBadge.text}
            </span>
          </div>

          <button
            type="button"
            disabled={!activeEventId || Boolean(acknowledgedAt) || isAcknowledging}
            onClick={onAcknowledge}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              acknowledgedAt
                ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : activeEventId
                  ? "bg-blue-600 text-white hover:bg-blue-500 active:scale-95 disabled:opacity-60"
                  : "cursor-not-allowed border border-slate-700 bg-slate-800 text-slate-500"
            }`}
          >
            {isAcknowledging ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : acknowledgedAt ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            {acknowledgedAt
              ? `Acknowledged (${new Date(acknowledgedAt).toLocaleTimeString()})`
              : "Safety Ops: Acknowledge"}
          </button>
        </div>

        {/* Log Stream */}
        <div className="ops-scroll flex-1 space-y-2.5 overflow-y-auto p-4 font-mono text-xs">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">
                    {entry.timestamp}
                  </span>
                  <span className="font-semibold text-sky-300">
                    {entry.source}
                  </span>
                </div>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getHttpBadgeClasses(entry.httpStatus)}`}
                >
                  {typeof entry.httpStatus === "number"
                    ? `HTTP ${entry.httpStatus}`
                    : entry.httpStatus}
                </span>
              </div>

              <p
                className={`mt-1.5 leading-relaxed ${
                  entry.level === "error"
                    ? "text-red-300"
                    : entry.level === "warn"
                      ? "text-amber-300"
                      : entry.level === "success"
                        ? "text-emerald-300"
                        : "text-slate-200"
                }`}
              >
                {entry.summary}
              </p>

              {entry.sid && (
                <p className="mt-1 text-[11px] text-emerald-400">
                  SID: {entry.sid}
                </p>
              )}

              {entry.detail && (
                <p className="mt-1 break-words rounded bg-slate-950/90 px-2 py-1 text-[11px] text-slate-400">
                  {entry.detail}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Footer Metadata */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/60 px-4 py-2.5 font-mono text-[11px] text-slate-400">
          <span>Events logged: {logs.length}</span>
          <span>Routes: /api/sos/arm • cancel • escalate</span>
        </div>
      </div>
    </section>
  );
}
