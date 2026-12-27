# LinQ SOS — Live Working Prototype

A Next.js (App Router) + Tailwind CSS live SOS prototype that sends **real automated WhatsApp emergency alerts** via server-side API routes and the **Twilio WhatsApp Sandbox** REST API (`fetch` + Basic Auth, zero heavy SDKs, Vercel serverless ready).

> **Live Test Prototype:** Sends real WhatsApp test alerts **ONLY** to the single configured demo contact (`EMERGENCY_WHATSAPP_TO`).

---

## Required Environment Variables (Vercel / Local)

Configure these exact **4 environment variables** in `.env.local` (for local runs) and in **Vercel Project Settings -> Environment Variables**:

| Variable | Description | Example |
| --- | --- | --- |
| `TWILIO_ACCOUNT_SID` | Your Twilio Account SID from the Twilio Console | `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` |
| `TWILIO_AUTH_TOKEN` | Your Twilio Auth Token from the Twilio Console | `your_twilio_auth_token` |
| `TWILIO_WHATSAPP_FROM` | Your Twilio WhatsApp Sandbox sender number | `whatsapp:+14155238886` |
| `EMERGENCY_WHATSAPP_TO` | Demo recipient WhatsApp number (must join Sandbox first) | `whatsapp:+91XXXXXXXXXX` |

---

## Twilio WhatsApp Sandbox Setup

1. Open **Twilio Console -> Messaging -> Try it out -> Send a WhatsApp message**.
2. From the recipient phone (`EMERGENCY_WHATSAPP_TO`), send the sandbox join code (e.g., `join <two-words>`) to `+14155238886` on WhatsApp.
3. Copy your `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` into `.env.local` or Vercel Environment Variables.

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in all 4 Twilio variables inside .env.local
npm run dev
```

Open `http://localhost:3000`.

---

## Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket (or run `vercel` CLI).
2. Import the project in Vercel.
3. Add all **4 environment variables** (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `EMERGENCY_WHATSAPP_TO`) in **Settings -> Environment Variables**.
4. Deploy.
