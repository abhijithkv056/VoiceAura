import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VoiceAura — Real-Time AI Voice Receptionist for India & US",
  description:
    "Automate inbound calls, customer inquiries, and appointment bookings 24/7 with streaming ASR/TTS, Gemini tool calling, Plivo telephony, calendar sync, and iOS/Android dashboard.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col font-sans">{children}</body>
    </html>
  );
}
