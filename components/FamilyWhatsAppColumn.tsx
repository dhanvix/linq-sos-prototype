"use client";

import { Fragment } from "react";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  MessageCircle,
  ShieldAlert,
  WifiOff,
} from "lucide-react";
import type { EnvConfigSummary, WhatsAppPreviewState } from "./types";

interface FamilyWhatsAppColumnProps {
  preview: WhatsAppPreviewState;
  configStatus: EnvConfigSummary;
}

function renderMessageWithMapsLink(body: string) {
  const urlRegex = /(https:\/\/maps\.google\.com\/\?q=[^\s]+)/g;
  const parts = body.split(urlRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("https://maps.google.com/?q=")) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-sky-700 underline decoration-sky-500/60 underline-offset-2 hover:text-sky-900"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function FamilyWhatsAppColumn({
  preview,
  configStatus,
}: FamilyWhatsAppColumnProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Column 3 • Recipient View
          </span>
          <h2 className="text-lg font-bold text-slate-900">
            Family WhatsApp Preview
          </h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            configStatus.configured
              ? "bg-emerald-100 text-emerald-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {configStatus.configured ? "Sandbox Connected" : "Env Missing"}
        </span>
      </div>

      {/* WhatsApp Card */}
      <div className="flex min-h-[560px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#efeae2] shadow-xl">
        {/* WhatsApp Top Bar */}
        <div className="flex items-center justify-between bg-[#075e54] px-4 py-3 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100/20 text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">
                Emergency Contact (Demo)
              </p>
              <p className="font-mono text-[11px] text-emerald-100/90">
                {configStatus.toMasked || "EMERGENCY_WHATSAPP_TO not set"}
              </p>
            </div>
          </div>
          <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
            Twilio Sandbox
          </span>
        </div>

        {/* Chat Area */}
        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
          <div className="space-y-3">
            <div className="mx-auto w-fit rounded-lg bg-white/85 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm">
              Today • LinQ SOS Automated Alert Channel
            </div>

            {preview.mode === "waiting" && (
              <div className="rounded-xl border border-slate-200/80 bg-white/90 p-4 text-xs text-slate-600 shadow-sm">
                <p className="font-semibold text-slate-800">
                  No WhatsApp message sent yet.
                </p>
                <p className="mt-1 leading-relaxed">
                  When the 10-second SOS countdown ends—or if Priya enters the
                  secret Duress PIN (<span className="font-mono font-bold">9999</span>)—the
                  exact automated WhatsApp message sent via Twilio will appear
                  here.
                </p>
              </div>
            )}

            {preview.mode === "cancelled" && (
              <div className="rounded-xl border border-emerald-200 bg-white p-4 text-xs text-slate-700 shadow-sm">
                <p className="font-bold text-emerald-800">
                  Cancelled Safely (PIN 1234)
                </p>
                <p className="mt-1">
                  Priya cancelled the SOS within the 10-second window. Zero
                  WhatsApp messages were sent to the emergency contact.
                </p>
              </div>
            )}

            {preview.mode === "offline_queued" && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 shadow-sm">
                <div className="flex items-center gap-2 font-bold">
                  <WifiOff className="h-4 w-4 text-amber-700" />
                  <span>Alert not sent — no connection</span>
                </div>
                <p className="mt-1.5 text-amber-900">
                  The SOS was queued locally on Priya&apos;s device. Toggle
                  internet back on to dispatch the real WhatsApp message.
                </p>
              </div>
            )}

            {(preview.mode === "standard_sos" ||
              preview.mode === "duress_sos") &&
              preview.body && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        preview.mode === "duress_sos"
                          ? "bg-purple-700 text-white"
                          : "bg-red-600 text-white"
                      }`}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      {preview.mode === "duress_sos"
                        ? "Secret Duress SOS (PIN 9999)"
                        : "Standard SOS Alert (Timer Expired)"}
                    </span>
                  </div>

                  {/* WhatsApp Incoming Bubble */}
                  <div className="relative max-w-full rounded-2xl rounded-tl-sm bg-white p-3.5 text-[13px] leading-relaxed text-slate-900 shadow-sm">
                    <p className="whitespace-pre-wrap break-words font-normal">
                      {renderMessageWithMapsLink(preview.body)}
                    </p>
                    <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
                      <span>{preview.timestamp || ""}</span>
                      {preview.deliveryStatus === "Sent" ? (
                        <CheckCheck className="h-4 w-4 text-sky-500" />
                      ) : preview.deliveryStatus === "Sending" ? (
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                      ) : preview.deliveryStatus === "Failed" ? (
                        <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {/* Honest Twilio Result Strip */}
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      preview.deliveryStatus === "Sent"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : preview.deliveryStatus === "Failed"
                          ? "border-red-300 bg-red-50 text-red-900"
                          : "border-blue-200 bg-blue-50 text-blue-900"
                    }`}
                  >
                    {preview.deliveryStatus === "Sent" && (
                      <div>
                        <p className="font-bold">
                          Sent via Twilio WhatsApp ({preview.twilioStatus || "queued"})
                        </p>
                        {preview.sid && (
                          <p className="mt-0.5 font-mono text-[11px]">
                            SID: {preview.sid}
                          </p>
                        )}
                      </div>
                    )}
                    {preview.deliveryStatus === "Sending" && (
                      <p className="font-semibold">
                        Sending message via Twilio REST API...
                      </p>
                    )}
                    {preview.deliveryStatus === "Failed" && (
                      <div>
                        <p className="font-bold">
                          Delivery Failed — Message Not Sent
                        </p>
                        <p className="mt-0.5 break-words text-[11px]">
                          {preview.error || "Unknown Twilio error"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
          </div>

          {/* Env Warning Helper if missing */}
          {!configStatus.configured && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-bold">Twilio Sandbox env vars missing:</p>
              <p className="mt-1 font-mono text-[11px]">
                {configStatus.missingVars.join(", ")}
              </p>
              <p className="mt-1 text-[11px] text-amber-900">
                Add these in <code className="font-mono">.env.local</code> or
                Vercel Project Settings to send real WhatsApp messages.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
