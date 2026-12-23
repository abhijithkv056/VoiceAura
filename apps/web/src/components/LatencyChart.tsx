"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const DATA = [
  {
    name: "India Edge\n(Plivo + Mumbai + Sarvam)",
    Network: 45,
    VAD_STT: 190,
    LLM_TTFT: 280,
    TTS_TTFA: 210,
  },
  {
    name: "US Edge\n(Plivo + Virginia + Gemini)",
    Network: 40,
    VAD_STT: 185,
    LLM_TTFT: 250,
    TTS_TTFA: 200,
  },
  {
    name: "Unoptimized Cross-Region\n(India Caller -> US Server)",
    Network: 290,
    VAD_STT: 240,
    LLM_TTFT: 390,
    TTS_TTFA: 280,
  },
];

export function LatencyChart() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            End-to-End Voice Turn Latency Breakdown (ms)
          </h3>
          <p className="text-xs text-slate-500">
            Illustrative architecture targets comparing regional edge hosting vs cross-continent routing.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Target: &lt;750ms TTFB
        </span>
      </div>

      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={DATA} layout="vertical" margin={{ top: 8, right: 18, left: 20, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
            <XAxis type="number" unit="ms" tick={{ fontSize: 11, fill: "#64748B" }} />
            <YAxis
              type="category"
              dataKey="name"
              width={165}
              tick={{ fontSize: 11, fill: "#334155" }}
            />
            <Tooltip
              formatter={(value: number) => [`${value} ms`, ""]}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #E2E8F0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar dataKey="Network" stackId="a" fill="#0F172A" name="Carrier RTT" radius={[0, 0, 0, 0]} />
            <Bar dataKey="VAD_STT" stackId="a" fill="#2563EB" name="VAD + Streaming STT" />
            <Bar dataKey="LLM_TTFT" stackId="a" fill="#0D9488" name="Gemini TTFT" />
            <Bar dataKey="TTS_TTFA" stackId="a" fill="#38BDF8" name="TTS First Audio" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
