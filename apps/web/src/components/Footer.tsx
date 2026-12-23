import Link from "next/link";
import { AudioLines } from "lucide-react";
import { ANDROID_APP_URL, GITHUB_URL, IOS_APP_URL } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <AudioLines className="h-4 w-4 text-cyan-300" />
              </span>
              VoiceAura
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
              Real-time AI voice receptionist and booking assistant built for high-call-volume
              small businesses across India and the United States. Powered by streaming ASR/TTS,
              Gemini tool calling, Plivo telephony, and calendar sync.
            </p>
            <p className="mt-3 text-xs text-slate-400">
              Prototype showcase · Inbound-first design (TRAI / TCPA & DPDP Act 2023 aware).
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Product
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link href="/demo" className="hover:text-slate-900">Live AI Demo</Link></li>
              <li><Link href="/pricing" className="hover:text-slate-900">Pricing (IN & US)</Link></li>
              <li><Link href="/dashboard" className="hover:text-slate-900">Owner Console</Link></li>
              <li><Link href="/download" className="hover:text-slate-900">iOS & Android Apps</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Links & Legal
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-slate-900">GitHub Repository</a></li>
              <li><a href={IOS_APP_URL} target="_blank" rel="noreferrer" className="hover:text-slate-900">iOS App (Placeholder)</a></li>
              <li><a href={ANDROID_APP_URL} target="_blank" rel="noreferrer" className="hover:text-slate-900">Android App (Placeholder)</a></li>
              <li><Link href="/privacy" className="hover:text-slate-900">Privacy & Recording Notice</Link></li>
              <li><Link href="/terms" className="hover:text-slate-900">Terms & Compliance</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-slate-100 pt-6 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} VoiceAura. Independent project prototype.</span>
          <span>Built with FastAPI · Pipecat · Plivo · Gemini · Sarvam AI (ready) · Next.js · Expo</span>
        </div>
      </div>
    </footer>
  );
}
