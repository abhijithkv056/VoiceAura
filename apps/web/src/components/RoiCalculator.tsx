"use client";

import { useState } from "react";
import { Calculator, TrendingUp } from "lucide-react";
import { formatCurrency, type RegionCode } from "@voiceaura/shared";

export function RoiCalculator() {
  const [region, setRegion] = useState<RegionCode>("IN");
  const [missedPerDay, setMissedPerDay] = useState(6);
  const [avgTicket, setAvgTicket] = useState(1200);
  const [conversionPct, setConversionPct] = useState(40);

  const growthPrice = region === "IN" ? 14999 : 299;
  const currency = region === "IN" ? "INR" : "USD";
  const effectiveTicket = region === "IN" ? avgTicket : Math.max(40, Math.round(avgTicket / 10));

  const recoveredBookingsPerMonth = Math.round(missedPerDay * 26 * (conversionPct / 100));
  const monthlyRevenue = recoveredBookingsPerMonth * effectiveTicket;
  const roiMultiple = growthPrice > 0 ? (monthlyRevenue / growthPrice).toFixed(1) : "0";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Calculator className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Missed-Call ROI Calculator</h3>
            <p className="text-xs text-slate-500">Estimate monthly revenue recovered by answering every call</p>
          </div>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs font-semibold">
          <button
            onClick={() => {
              setRegion("IN");
              setAvgTicket(1200);
            }}
            className={`rounded-md px-3 py-1 ${region === "IN" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            INR
          </button>
          <button
            onClick={() => {
              setRegion("US");
              setAvgTicket(1200);
            }}
            className={`rounded-md px-3 py-1 ${region === "US" ? "bg-slate-900 text-white" : "text-slate-600"}`}
          >
            USD
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>Missed / after-hours calls per day</span>
              <span className="font-bold text-slate-900">{missedPerDay}</span>
            </div>
            <input
              type="range"
              min={1}
              max={30}
              value={missedPerDay}
              onChange={(e) => setMissedPerDay(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>Average booking / service value</span>
              <span className="font-bold text-slate-900">{formatCurrency(effectiveTicket, currency)}</span>
            </div>
            <input
              type="range"
              min={300}
              max={5000}
              step={100}
              value={avgTicket}
              onChange={(e) => setAvgTicket(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>Caller-to-booking conversion rate</span>
              <span className="font-bold text-slate-900">{conversionPct}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={80}
              step={5}
              value={conversionPct}
              onChange={(e) => setConversionPct(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl bg-slate-900 p-6 text-white">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
            <TrendingUp className="h-4 w-4" />
            Estimated Monthly Impact
          </div>
          <p className="mt-2 text-4xl font-bold tracking-tight">
            {formatCurrency(monthlyRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            ~{recoveredBookingsPerMonth} recovered bookings / month (26 working days)
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
            <div>
              <span className="text-slate-400">Growth Plan</span>
              <p className="font-semibold">{formatCurrency(growthPrice, currency)}/mo</p>
            </div>
            <div>
              <span className="text-slate-400">Estimated ROI</span>
              <p className="font-semibold text-emerald-400">{roiMultiple}× return</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
