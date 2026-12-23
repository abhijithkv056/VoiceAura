import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-white py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-slate-900">Terms & Telecom Compliance</h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            This repository is an independent working prototype demonstrating an AI voice receptionist
            for small businesses in India and the United States.
          </p>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-slate-700">
            <li><strong>Inbound-first design:</strong> Purely inbound customer-initiated calls handled via Plivo generally do not require outbound telemarketing DLT registration in India.</li>
            <li><strong>Outbound expansion:</strong> Before enabling automated outbound reminder or promotional calls, Indian businesses must complete TRAI Principal Entity DLT registration, A2P voice declaration, DND scrubbing, and 140/160 series numbering; US businesses must honor TCPA prior express consent rules.</li>
            <li><strong>Prototype pricing:</strong> Subscription tiers shown on the website (starting at ₹5,999/mo IN and $149/mo US) are indicative prototype pricing excluding applicable taxes (18% GST in India).</li>
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
}
