import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LiveVoiceDemo } from "@/components/LiveVoiceDemo";

export default function DemoPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-[#F7F9FC] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Interactive Demo Studio
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                Talk to your AI receptionist
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">
                Every call runs over WebSockets against the live VoiceAura backend. Zero API keys
                required in Simulator Mode; plug in `GEMINI_API_KEY` for live Gemini 2.5 Flash tool calling.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Open Owner Console →
            </Link>
          </div>
          <LiveVoiceDemo />
        </div>
      </main>
      <Footer />
    </div>
  );
}
