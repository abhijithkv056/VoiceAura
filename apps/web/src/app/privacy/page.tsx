import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-white py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 prose prose-slate">
          <h1 className="text-3xl font-bold text-slate-900">Privacy & Call Recording Notice</h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            VoiceAura is designed with India&apos;s Digital Personal Data Protection (DPDP) Act 2023
            and US two-party/one-party call-recording consent expectations in mind.
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-slate-700">
            <li><strong>Opening disclosure:</strong> Every inbound call can announce that the caller is speaking with an AI receptionist and that the call may be recorded for booking accuracy.</li>
            <li><strong>Minimal data collection:</strong> Only caller phone number, name, requested service, slot time, and transcript are stored to fulfill the booking and notify the business owner.</li>
            <li><strong>Prototype storage:</strong> Local development stores demo data in SQLite on your machine. Production deployments should use encrypted PostgreSQL (e.g., AWS Mumbai `ap-south-1` or US region) with configurable retention windows.</li>
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
