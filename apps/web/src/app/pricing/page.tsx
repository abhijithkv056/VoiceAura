import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PricingSection } from "@/components/PricingSection";
import { RoiCalculator } from "@/components/RoiCalculator";
import { FaqAccordion } from "@/components/FaqAccordion";

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-[#F7F9FC]">
        <div className="pt-8">
          <PricingSection showComparison />
        </div>
        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
          <RoiCalculator />
        </section>
        <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6 lg:px-8">
          <h2 className="mb-6 text-center text-2xl font-bold text-slate-900">Billing & Setup FAQ</h2>
          <FaqAccordion />
        </section>
      </main>
      <Footer />
    </div>
  );
}
