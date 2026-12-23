import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  Globe2,
  PhoneForwarded,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Scissors,
  Wrench,
  UtensilsCrossed,
  GraduationCap,
  Building2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LiveVoiceDemo } from "@/components/LiveVoiceDemo";
import { LatencyChart } from "@/components/LatencyChart";
import { TranscriptReplay } from "@/components/TranscriptReplay";
import { PricingSection } from "@/components/PricingSection";
import { RoiCalculator } from "@/components/RoiCalculator";
import { MobileShowcase } from "@/components/MobileShowcase";
import { FaqAccordion } from "@/components/FaqAccordion";

const VERTICALS = [
  { icon: Stethoscope, title: "Clinics & Dental", desc: "Consultations, cleaning slots, lab timings & urgent pain escalations." },
  { icon: Scissors, title: "Salons & Spas", desc: "Stylist availability, package pricing, weekend bookings & reschedules." },
  { icon: Wrench, title: "Auto & Home Services", desc: "Oil changes, AC/HVAC repair, plumbing dispatch & same-day slots." },
  { icon: UtensilsCrossed, title: "Restaurants & Cafes", desc: "Table reservations, party sizes, hours, directions & dietary FAQs." },
  { icon: GraduationCap, title: "Coaching & Fitness", desc: "Demo class bookings, batch schedules, fee inquiries & callbacks." },
  { icon: Building2, title: "Real Estate & Legal", desc: "Property visit scheduling, lead qualification & priority agent handoff." },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F6F9FF] to-[#F7F9FC] pb-16 pt-14 sm:pt-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Built for India & US small businesses · Plivo + Gemini + Sarvam-ready
                </div>
                <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                  Never miss another{" "}
                  <span className="bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent">
                    booking call
                  </span>
                  —day or night.
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  VoiceAura answers inbound calls in natural English, Hindi, or Hinglish, checks
                  live calendar availability, books & reschedules appointments, answers FAQs, and
                  syncs instantly to your iOS and Android dashboard.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#demo"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    Try Live AI Receptionist
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                  >
                    View Pricing (from ₹5,999/mo · $149/mo)
                  </Link>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-500">
                  <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-blue-600" /> 24/7 Instant Pickup</span>
                  <span className="flex items-center gap-1.5"><Globe2 className="h-4 w-4 text-teal-600" /> EN · HI · Hinglish · US</span>
                  <span className="flex items-center gap-1.5"><CalendarCheck className="h-4 w-4 text-emerald-600" /> Conflict-Free Calendar</span>
                  <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-slate-700" /> DPDP / TCPA Ready</span>
                </div>
              </div>

              {/* Hero Live Card */}
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 p-6 text-white shadow-2xl">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      Inbound Call · Plivo IN
                    </span>
                    <span className="font-mono text-slate-400">640ms TTFB</span>
                  </div>

                  <div className="mt-6 flex items-center justify-center gap-1.5 py-4">
                    {[0.35, 0.7, 1, 0.55, 0.9, 0.45, 0.95, 0.65, 0.4, 0.85, 0.5, 0.75, 0.4].map(
                      (h, idx) => (
                        <span
                          key={idx}
                          className="waveform-bar w-1.5 rounded-full bg-gradient-to-t from-blue-500 to-cyan-300"
                          style={{
                            height: `${Math.round(h * 58)}px`,
                            animationDelay: `${idx * 0.09}s`,
                          }}
                        />
                      )
                    )}
                  </div>

                  <div className="mt-4 space-y-2.5 text-xs">
                    <div className="rounded-xl bg-white/10 px-3.5 py-2.5 text-slate-100">
                      “Kal shaam 6 baje dental cleaning book karna hai.”
                    </div>
                    <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] text-cyan-200">
                      ⚡ check_availability() → 6:00 PM IST OPEN
                    </div>
                    <div className="rounded-xl bg-blue-600/80 px-3.5 py-2.5 text-white">
                      “Confirmed! Reference VA-1041. WhatsApp confirmation queued.”
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                How It Works
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Live in minutes—keep your existing phone number
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  icon: PhoneForwarded,
                  title: "Forward your IN or US number",
                  desc: "Route busy, unanswered, or after-hours calls to your Plivo number with zero hardware or SIM swaps.",
                },
                {
                  step: "02",
                  icon: Sparkles,
                  title: "AI answers, checks & books live",
                  desc: "Streaming speech + Gemini tool calling reads your real services, hours, FAQs, and open calendar slots.",
                },
                {
                  step: "03",
                  icon: Smartphone,
                  title: "Syncs to iOS, Android & Calendar",
                  desc: "Get instant call summaries, transcripts, booking codes, WhatsApp/SMS notices, and escalation alerts.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 transition hover:bg-white hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-cyan-300">
                      <item.icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-400">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Interactive Demo */}
        <section id="demo" className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                  Interactive Sandbox
                </p>
                <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
                  Test the real AI receptionist now
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-slate-600">
                  Connected live to the FastAPI WebSocket engine. Try booking in Hinglish, asking
                  about fees & UPI, rescheduling <span className="font-mono">VA-1041</span>, or
                  triggering an emergency human escalation.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                Open Owner Console to inspect bookings →
              </Link>
            </div>
            <LiveVoiceDemo />
          </div>
        </section>

        {/* Performance & Walkthroughs */}
        <section id="benchmarks" className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                Performance & Reliability
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Fast enough to feel like a real front desk
              </h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <LatencyChart />
              <TranscriptReplay />
            </div>
          </div>
        </section>

        {/* High-Call-Volume Industries */}
        <section className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
                Built For High-Call-Volume Businesses
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Wherever customers call to ask or book
              </h2>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {VERTICALS.map((v) => (
                <div
                  key={v.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <v.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{v.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600">{v.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <div className="border-t border-slate-200 bg-slate-50/70">
          <PricingSection />
        </div>

        {/* ROI Calculator */}
        <section className="pb-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <RoiCalculator />
          </div>
        </section>

        {/* Mobile Showcase */}
        <MobileShowcase />

        {/* FAQ */}
        <section id="faq" className="py-16">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">FAQ</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Common questions
              </h2>
            </div>
            <FaqAccordion />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
