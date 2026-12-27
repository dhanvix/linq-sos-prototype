import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LinQ SOS — Live Working Prototype",
  description:
    "Live working emergency SOS prototype sending real WhatsApp test alerts via Twilio WhatsApp Sandbox and Next.js App Router API routes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
