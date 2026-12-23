"use client";

import { useState } from "react";
import { PhoneCall, Wrench } from "lucide-react";

const SCENARIOS = [
  {
    id: "clinic",
    label: "Dental Clinic (IN)",
    meta: "Hinglish · Plivo IN · Booked in 48s",
    turns: [
      { who: "caller", text: "Kal shaam 5 baje dental cleaning slot mil sakta hai?" },
      { who: "tool", text: "check_availability(date='tomorrow', service='Dental Cleaning') → 17:00 IST OPEN" },
      { who: "agent", text: "Haan bilkul! Kal 5:00 PM IST open hai (₹1,200). Naam aur phone bata dijiye?" },
      { who: "caller", text: "Rohan Sharma, 98450 11223." },
      { who: "tool", text: "book_appointment(Rohan, +919845011223, 17:00) → VA-1041 + WhatsApp queued" },
      { who: "agent", text: "Confirmed! Ref VA-1041. WhatsApp confirmation bhej diya hai." },
    ],
  },
  {
    id: "salon",
    label: "Salon & Spa (IN)",
    meta: "English + Hindi · Plivo IN · Booked in 39s",
    turns: [
      { who: "caller", text: "Do you have a slot for Hydra Glow Facial this Saturday afternoon?" },
      { who: "tool", text: "check_availability(date='Sat', service='Hydra Glow Facial') → 2:30 PM, 4:00 PM" },
      { who: "agent", text: "Yes! Riya has 2:30 PM and 4:00 PM open (₹2,400, 60 mins). Which one works?" },
      { who: "caller", text: "2:30 PM please. I'm Kavya, 99001 44556." },
      { who: "tool", text: "book_appointment(Kavya, +919900144556, 14:30) → VA-1084 + .ics updated" },
      { who: "agent", text: "You're booked for Saturday at 2:30 PM! Reference VA-1084 sent on WhatsApp." },
    ],
  },
  {
    id: "auto",
    label: "Auto & HVAC (US)",
    meta: "English · Plivo US · Escalated & Logged",
    turns: [
      { who: "caller", text: "How much is a full synthetic oil change and can I come in tomorrow morning?" },
      { who: "tool", text: "list_services() → Full Synthetic Oil Change ($79, 45 min)" },
      { who: "tool", text: "check_availability(date='tomorrow', service='Oil Change') → 9:30 AM, 11:00 AM" },
      { who: "agent", text: "It's $79 and takes about 45 minutes. We have 9:30 AM and 11:00 AM open tomorrow." },
      { who: "caller", text: "Also my check engine light is flashing — can I talk to a technician?" },
      { who: "tool", text: "transfer_to_human(reason='Flashing check engine light', urgency='high')" },
      { who: "agent", text: "Of course — transferring you to our lead technician Marcus right away." },
    ],
  },
];

export function TranscriptReplay() {
  const [activeId, setActiveId] = useState("clinic");
  const active = SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <PhoneCall className="h-4 w-4 text-blue-600" />
          <h3 className="text-base font-semibold text-slate-900">Sample Call Walkthroughs</h3>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveId(s.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeId === s.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs font-medium text-slate-500">{active.meta}</p>

      <div className="mt-4 space-y-2.5">
        {active.turns.map((t, i) => {
          if (t.who === "tool") {
            return (
              <div
                key={i}
                className="mx-2 flex items-center gap-2 rounded-lg border border-cyan-200 bg-cyan-50/70 px-3 py-1.5 font-mono text-[11px] text-cyan-900"
              >
                <Wrench className="h-3 w-3 shrink-0 text-cyan-700" />
                <span className="truncate">{t.text}</span>
              </div>
            );
          }
          return (
            <div
              key={i}
              className={`flex ${t.who === "caller" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                  t.who === "caller"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                {t.text}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
