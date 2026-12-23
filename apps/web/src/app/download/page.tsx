import { Terminal, Smartphone } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { MobileShowcase } from "@/components/MobileShowcase";

export default function DownloadPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-[#F7F9FC]">
        <MobileShowcase />
        <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-2.5">
              <Terminal className="h-5 w-5 text-blue-600" />
              <h2 className="text-lg font-bold text-slate-900">Run Prototype on iPhone & Android via Expo Go</h2>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              No local Xcode or Android Studio required to preview the mobile dashboard on your physical phone.
            </p>
            <ol className="mt-5 space-y-3 text-sm text-slate-700 list-decimal list-inside">
              <li>Install <strong>Expo Go</strong> from the Apple App Store (iOS) or Google Play Store (Android).</li>
              <li>Start the VoiceAura backend: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev:api</code></li>
              <li>Start the mobile app: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev:mobile</code></li>
              <li>Scan the QR code in your terminal with your phone camera (iOS) or Expo Go app (Android).</li>
              <li>On the login screen, expand <strong>Server URL</strong> and enter your computer&apos;s LAN IP (e.g., <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">http://192.168.1.10:8000</code>), then tap <strong>Try Demo Clinic</strong>.</li>
            </ol>
            <div className="mt-6 flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-xs text-blue-900">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <p>
                For App Store (.ipa) and Google Play (.aab) distribution, run <code className="font-mono">eas build --platform all</code> inside <code className="font-mono">apps/mobile</code> using the included <code className="font-mono">eas.json</code> profiles.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
