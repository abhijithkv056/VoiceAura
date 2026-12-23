"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How do I connect my existing Indian or US business phone number?",
    a: "Simply enable call forwarding (always, when busy, or after hours) on your Airtel/Jio/business line or US carrier to your dedicated Plivo number. VoiceAura answers within a second without changing the number customers already know.",
  },
  {
    q: "Does it understand Hinglish and Indian regional languages?",
    a: "Yes. Out of the box it handles English (IN/US), Hindi, and code-mixed Hinglish (e.g., 'Kal shaam 5 baje slot book karna hai'). Plugging in a Sarvam AI API key unlocks native 8kHz streaming STT/TTS across Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, and more.",
  },
  {
    q: "Do I need TRAI / DLT registration for an inbound AI receptionist?",
    a: "For purely inbound calls initiated by your customers, outbound telemarketing DLT registration is generally not required. If you later add automated outbound reminder/promotional calls in India, TRAI requires Principal Entity DLT registration, A2P declaration, and 140/160 series numbers. In the US, outbound automation requires TCPA consent compliance.",
  },
  {
    q: "Which AI model and telephony stack powers VoiceAura?",
    a: "The prototype defaults to a zero-key Simulator Mode so you can test every feature instantly. Adding GEMINI_API_KEY switches to live Gemini 2.5 Flash function calling. Adding PLIVO_* credentials and the optional Pipecat voice extra enables live inbound PSTN phone calls in both India and the US.",
  },
  {
    q: "How does calendar sync avoid double bookings?",
    a: "Every booking runs an atomic conflict check against business hours, service duration, and existing non-cancelled appointments. The built-in calendar also exposes a live RFC 5545 .ics feed compatible with Apple Calendar, Google Calendar, and Outlook, plus an optional Google Calendar API adapter.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div
            key={item.q}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition"
          >
            <button
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              <span>{item.q}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
