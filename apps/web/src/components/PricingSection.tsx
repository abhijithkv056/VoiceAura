"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import {
  ANNUAL_DISCOUNT_PERCENT,
  COMPARISON_ROWS,
  formatCurrency,
  getApproxCalls,
  getDisplayPrice,
  getIncludedMinutes,
  getOverageRate,
  INDIA_GST_PERCENT,
  PRICING_TIERS,
  type RegionCode,
} from "@voiceaura/shared";

export function PricingSection({ showComparison = false }: { showComparison?: boolean }) {
  const [region, setRegion] = useState<RegionCode>("IN");
  const [annual, setAnnual] = useState(false);

  const currency = region === "IN" ? "INR" : "USD";

  return (
    <section id="pricing" className="py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">
            Simple, Transparent Pricing
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Less than one missed booking a week
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">
            Choose India (INR) or United States (USD) plans with Plivo inbound numbers, streaming AI
            voice, calendar sync, and our iOS & Android dashboard included.
          </p>

          {/* Region & Billing Toggles */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                onClick={() => setRegion("IN")}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  region === "IN"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                India (₹ INR)
              </button>
              <button
                onClick={() => setRegion("US")}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  region === "US"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                United States ($ USD)
              </button>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                onClick={() => setAnnual(false)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  !annual ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setAnnual(true)}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                  annual ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Annual
                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  -{ANNUAL_DISCOUNT_PERCENT}%
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Tier Cards */}
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {PRICING_TIERS.map((tier) => {
            const price = getDisplayPrice(tier, region, annual);
            const overage = getOverageRate(tier, region);
            return (
              <div
                key={tier.id}
                className={`relative flex flex-col rounded-2xl border p-7 transition ${
                  tier.highlighted
                    ? "border-blue-600 bg-white shadow-xl ring-1 ring-blue-600"
                    : "border-slate-200 bg-white shadow-sm hover:shadow-md"
                }`}
              >
                {tier.highlighted && (
                  <span className="absolute -top-3 left-6 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-semibold text-white shadow">
                    Most Popular
                  </span>
                )}
                <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                <p className="mt-1 text-xs text-slate-500 min-h-[34px]">{tier.tagline}</p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-slate-900">
                    {formatCurrency(price, currency)}
                  </span>
                  <span className="text-sm text-slate-500">/mo</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {annual ? "Billed annually · " : ""}
                  {region === "IN" ? `+ ${INDIA_GST_PERCENT}% GST` : "Taxes as applicable"}
                </p>

                <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                  <div className="font-semibold">
                    {getIncludedMinutes(tier, region).toLocaleString()} AI voice mins (~{getApproxCalls(tier, region).toLocaleString()} calls)
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    {tier.numbersIncluded} · Overage {formatCurrency(overage, currency)}/min
                  </div>
                </div>

                <ul className="mt-6 flex-1 space-y-2.5 text-sm text-slate-700">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/demo"
                  className={`mt-7 block rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition ${
                    tier.highlighted
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            );
          })}
        </div>

        {/* Enterprise & Multi-Location Band */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Enterprise & Multi-Location
            </p>
            <h3 className="mt-1 text-lg font-bold">
              {region === "IN" ? "Custom plans from ₹99,000/mo" : "From $1,999/mo · Custom annual SLAs"}
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              High concurrency, multi-branch routing, custom CRM/ERP webhooks, dedicated support, and volume per-minute rates.
            </p>
          </div>
          <Link
            href="/demo"
            className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
          >
            Book Architecture Call
          </Link>
        </div>

        {/* Transparency note */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>
            Prototype pricing powered by Plivo + Gemini (+ optional Sarvam AI for Indian languages).
            Inbound-first setup — no outbound spam calling. Cancel anytime.
          </span>
        </div>

        {showComparison && (
          <div className="mt-14 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Feature</th>
                  <th className="px-5 py-3.5 font-semibold">Starter</th>
                  <th className="px-5 py-3.5 font-semibold text-blue-700">Growth</th>
                  <th className="px-5 py-3.5 font-semibold">Scale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-800">{row.feature}</td>
                    <td className="px-5 py-3.5 text-slate-600">{row.starter}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{row.growth}</td>
                    <td className="px-5 py-3.5 text-slate-600">{row.scale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
