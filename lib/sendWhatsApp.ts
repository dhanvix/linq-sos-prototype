export interface WhatsAppSendResult {
  ok: boolean;
  sid: string | null;
  status: string;
  error: string | null;
}

export interface WhatsAppConfigStatus {
  configured: boolean;
  missingVars: string[];
  fromConfigured: boolean;
  toConfigured: boolean;
  toMasked: string | null;
}

function normalizeWhatsAppAddress(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase().startsWith("whatsapp:")) {
    return `whatsapp:${trimmed.slice("whatsapp:".length).trim()}`;
  }
  if (trimmed.startsWith("+")) {
    return `whatsapp:${trimmed}`;
  }
  return trimmed;
}

function maskPhoneNumber(value: string | undefined): string | null {
  if (!value || !value.trim()) return null;
  const normalized = normalizeWhatsAppAddress(value);
  const rawNumber = normalized.replace(/^whatsapp:/i, "");
  if (rawNumber.length <= 4) {
    return `whatsapp:${"•".repeat(rawNumber.length)}`;
  }
  const visiblePrefix = rawNumber.slice(0, 3);
  const visibleSuffix = rawNumber.slice(-4);
  const hiddenCount = Math.max(2, rawNumber.length - 7);
  return `whatsapp:${visiblePrefix}${"•".repeat(hiddenCount)}${visibleSuffix}`;
}

export function getWhatsAppConfigStatus(): WhatsAppConfigStatus {
  const requiredVars = [
    "TWILIO_ACCOUNT_SID",
    "TWILIO_AUTH_TOKEN",
    "TWILIO_WHATSAPP_FROM",
    "EMERGENCY_WHATSAPP_TO",
  ] as const;

  const missingVars = requiredVars.filter((name) => {
    const value = process.env[name];
    return !value || value.trim().length === 0;
  });

  return {
    configured: missingVars.length === 0,
    missingVars: [...missingVars],
    fromConfigured: Boolean(process.env.TWILIO_WHATSAPP_FROM?.trim()),
    toConfigured: Boolean(process.env.EMERGENCY_WHATSAPP_TO?.trim()),
    toMasked: maskPhoneNumber(process.env.EMERGENCY_WHATSAPP_TO),
  };
}

export async function sendWhatsApp(body: string): Promise<WhatsAppSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const from = normalizeWhatsAppAddress(process.env.TWILIO_WHATSAPP_FROM ?? "");
  const to = normalizeWhatsAppAddress(process.env.EMERGENCY_WHATSAPP_TO ?? "");

  const missing: string[] = [];
  if (!accountSid) missing.push("TWILIO_ACCOUNT_SID");
  if (!authToken) missing.push("TWILIO_AUTH_TOKEN");
  if (!from) missing.push("TWILIO_WHATSAPP_FROM");
  if (!to) missing.push("EMERGENCY_WHATSAPP_TO");

  if (missing.length > 0) {
    return {
      ok: false,
      sid: null,
      status: "failed",
      error: `Missing Twilio environment variable(s): ${missing.join(", ")}`,
    };
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
  const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

  const formBody = new URLSearchParams({
    From: from,
    To: to,
    Body: body,
  });

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as
      | {
          sid?: string;
          status?: string;
          message?: string;
          code?: number | string;
        }
      | null;

    if (!response.ok) {
      const codePrefix = data?.code ? `Twilio Error ${data.code}: ` : "";
      const message =
        data?.message || `Twilio HTTP ${response.status} ${response.statusText}`;
      return {
        ok: false,
        sid: data?.sid ?? null,
        status: data?.status ?? "failed",
        error: `${codePrefix}${message}`,
      };
    }

    return {
      ok: true,
      sid: data?.sid ?? null,
      status: data?.status ?? "queued",
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      sid: null,
      status: "failed",
      error:
        err instanceof Error
          ? `Network error calling Twilio: ${err.message}`
          : "Network error calling Twilio",
    };
  }
}
