import Link from "next/link";
import { Bell, CalendarCheck2, CheckCircle2, PhoneCall, Smartphone } from "lucide-react";
import { ANDROID_APP_URL, IOS_APP_URL } from "@/lib/config";

export function MobileShowcase() {
  return (
    <section className="py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-slate-900 px-6 py-12 text-white sm:px-12 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                <Smartphone className="h-3.5 w-3.5" /> iOS & Android Dashboard
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Run your front desk from your pocket
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
                Built with React Native & Expo for both iPhone and Android. Get real-time alerts
                when a call arrives, read full transcripts & AI tool calls, reschedule bookings,
                update FAQs/prices, or test-drive your receptionist anywhere.
              </p>

              <ul className="mt-6 space-y-2.5 text-sm text-slate-200">
                {[
                  "Live active-call banner synced over WebSocket",
                  "One-tap AI pause or after-hours forwarding mode",
                  "Add bookings to Apple / Google phone calendar",
                  "In-app test call with spoken replies (Expo Go ready)",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={IOS_APP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
                >
                  Download for iOS
                </a>
                <a
                  href={ANDROID_APP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Download for Android
                </a>
                <Link
                  href="/download"
                  className="rounded-xl px-4 py-2.5 text-sm font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Expo Go setup →
                </Link>
              </div>
            </div>

            {/* Dual Phone Mockup */}
            <div className="flex items-center justify-center gap-4 sm:gap-6">
              <div className="w-[210px] rounded-[2rem] border-4 border-slate-700 bg-white p-3.5 text-slate-900 shadow-2xl">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200" />
                <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-700">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5">
                    ● Live Sync
                  </span>
                  <Bell className="h-3.5 w-3.5 text-slate-500" />
                </div>
                <div className="mt-3 rounded-xl bg-slate-900 p-3 text-white">
                  <p className="text-[10px] text-cyan-300">Active Inbound Call</p>
                  <p className="mt-0.5 text-xs font-semibold">+91 98450 11223</p>
                  <p className="mt-1 text-[10px] text-slate-300">Hinglish · Checking 5 PM slot</p>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[9px] text-slate-500">Calls</p>
                    <p className="text-base font-bold">24</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2.5">
                    <p className="text-[9px] text-blue-600">Booked</p>
                    <p className="text-base font-bold text-blue-700">11</p>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 text-[10px]">
                  <div className="flex items-center gap-2 rounded-lg border border-slate-100 p-2">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="truncate font-medium">VA-1041 · Rohan · 5 PM</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-100 p-2">
                    <PhoneCall className="h-3.5 w-3.5 text-blue-600" />
                    <span className="truncate font-medium">Ananya · Fee inquiry</span>
                  </div>
                </div>
              </div>

              <div className="hidden w-[195px] translate-y-6 rounded-[2rem] border-4 border-slate-700 bg-slate-50 p-3.5 text-slate-900 shadow-2xl sm:block">
                <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300" />
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Call Transcript
                </p>
                <div className="mt-2.5 space-y-2 text-[10px]">
                  <div className="rounded-xl bg-white p-2 shadow-sm">
                    Namaste! Aarav Dental Clinic, Aria speaking.
                  </div>
                  <div className="ml-4 rounded-xl bg-blue-600 p-2 text-white">
                    Kal shaam 5 baje slot hai?
                  </div>
                  <div className="rounded-lg bg-cyan-50 px-2 py-1 font-mono text-[9px] text-cyan-800">
                    check_availability → OK
                  </div>
                  <div className="rounded-xl bg-white p-2 shadow-sm">
                    Haan! 5:00 PM open hai. Book kar doon?
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
