"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Calendar,
  Download,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  createApiClient,
  formatCurrency,
  formatDateTime,
  formatDuration,
  formatPhone,
  type Appointment,
  type CallRecord,
  type DashboardSummary,
  type NotificationOutboxItem,
} from "@voiceaura/shared";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { API_URL } from "@/lib/config";

export default function DashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [bookings, setBookings] = useState<Appointment[]>([]);
  const [outbox, setOutbox] = useState<NotificationOutboxItem[]>([]);
  const [icsUrl, setIcsUrl] = useState<string>("");
  const [tab, setTab] = useState<"overview" | "calls" | "bookings" | "outbox">("overview");
  const [liveConnected, setLiveConnected] = useState(false);
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: API_URL,
        getToken: () => tokenRef.current,
      }),
    []
  );

  const loadAll = useCallback(async () => {
    if (!tokenRef.current) return;
    setLoading(true);
    try {
      const [sum, cl, bk, ob, status] = await Promise.all([
        api.getDashboardSummary(),
        api.listCalls(),
        api.listBookings(),
        api.getNotificationOutbox(),
        api.getIntegrationsStatus(),
      ]);
      setSummary(sum);
      setCalls(cl);
      setBookings(bk);
      setOutbox(ob);
      setIcsUrl(status.ics_feed_url);
      setError(null);
    } catch (e: any) {
      setError(e?.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, [api]);

  const handleDemoLogin = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const auth = await api.demoLogin();
      setToken(auth.access_token);
      tokenRef.current = auth.access_token;
      await loadAll();
    } catch {
      setError(`Backend unreachable at ${API_URL}. Run \`npm run dev:api\` and click retry.`);
      setLoading(false);
    }
  }, [api, loadAll]);

  useEffect(() => {
    handleDemoLogin();
  }, [handleDemoLogin]);

  useEffect(() => {
    if (!token) return;
    const ws = new WebSocket(api.getWsUrl(`/ws/dashboard?token=${encodeURIComponent(token)}`));
    ws.onopen = () => setLiveConnected(true);
    ws.onclose = () => setLiveConnected(false);
    ws.onmessage = () => {
      loadAll();
    };
    return () => ws.close();
  }, [token, api, loadAll]);

  async function inspectCall(id: number) {
    try {
      const detail = await api.getCall(id);
      setSelectedCall(detail);
    } catch {
      // ignore
    }
  }

  async function switchTemplate(tpl: "clinic" | "salon" | "auto_service") {
    try {
      await api.applyTemplate(tpl);
      await loadAll();
    } catch (e: any) {
      setError(e?.message || "Template switch failed");
    }
  }

  const currency = summary?.currency || "INR";

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 bg-[#F7F9FC] py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">Owner Console (Web Preview)</h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    liveConnected
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  ● {liveConnected ? "Live WS" : "Offline"}
                </span>
              </div>
              <p className="text-sm text-slate-500">
                Mirrors the exact REST & WebSocket backend powering the iOS and Android mobile app.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs">
                <button onClick={() => switchTemplate("clinic")} className="rounded px-2.5 py-1 hover:bg-slate-100">Clinic (IN)</button>
                <button onClick={() => switchTemplate("salon")} className="rounded px-2.5 py-1 hover:bg-slate-100">Salon (IN)</button>
                <button onClick={() => switchTemplate("auto_service")} className="rounded px-2.5 py-1 hover:bg-slate-100">Auto (US)</button>
              </div>
              {icsUrl && (
                <a
                  href={icsUrl}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> .ics Feed
                </a>
              )}
              <button
                onClick={() => (token ? loadAll() : handleDemoLogin())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {error}
            </div>
          )}

          {/* KPI Grid */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Calls", value: summary?.total_calls ?? 0, sub: `${summary?.today_calls ?? 0} today`, icon: PhoneCall, color: "text-blue-600 bg-blue-50" },
              { label: "Confirmed Bookings", value: summary?.total_confirmed_bookings ?? 0, sub: `${summary?.today_bookings ?? 0} created today`, icon: Calendar, color: "text-emerald-600 bg-emerald-50" },
              { label: "Revenue Captured", value: formatCurrency(summary?.revenue_captured ?? 0, currency), sub: `Avg latency ${summary?.avg_latency_ms ?? 0}ms`, icon: Sparkles, color: "text-teal-600 bg-teal-50" },
              { label: "Escalations", value: summary?.escalated_calls ?? 0, sub: `Mode: ${summary?.runtime_mode?.llm_mode ?? "simulator"}`, icon: ShieldAlert, color: "text-rose-600 bg-rose-50" },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{k.label}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${k.color}`}>
                    <k.icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">{k.value}</p>
                <p className="mt-0.5 text-xs text-slate-500">{k.sub}</p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div className="mt-6 flex gap-2 border-b border-slate-200 pb-2">
            {(["overview", "calls", "bookings", "outbox"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
                  tab === t
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {(tab === "overview" || tab === "calls") && (
            <div className="mt-6 grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">Recent Calls</h2>
                  <Activity className="h-4 w-4 text-slate-400" />
                </div>
                <div className="divide-y divide-slate-100">
                  {calls.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">No calls recorded yet.</p>
                  ) : (
                    calls.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => inspectCall(c.id)}
                        className="flex w-full items-start justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {c.caller_name || formatPhone(c.caller_phone_e164)}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                              {c.language_detected}
                            </span>
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                              {c.source}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {c.summary || "Live or pending summary..."}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              c.outcome === "booked"
                                ? "bg-emerald-100 text-emerald-700"
                                : c.outcome === "escalated"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {c.outcome}
                          </span>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatDuration(c.duration_seconds)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">Call Transcript Inspector</h2>
                </div>
                <div className="space-y-2.5 p-4 max-h-[420px] overflow-y-auto">
                  {!selectedCall ? (
                    <p className="text-xs text-slate-500">Click any call row to inspect its transcript and tool calls.</p>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-slate-700">
                        Call #{selectedCall.id} · {selectedCall.avg_latency_ms || 0}ms avg latency
                      </p>
                      {(selectedCall.transcripts || []).map((t) => (
                        <div
                          key={t.id}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            t.speaker === "caller"
                              ? "ml-6 bg-blue-600 text-white"
                              : "mr-4 bg-slate-100 text-slate-800"
                          }`}
                        >
                          {t.text}
                        </div>
                      ))}
                      {(selectedCall.tool_invocations || []).map((inv) => (
                        <div
                          key={inv.id}
                          className="rounded-lg bg-cyan-50 px-2.5 py-1.5 font-mono text-[10px] text-cyan-900"
                        >
                          ⚡ {inv.tool_name} ({inv.duration_ms}ms)
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {(tab === "overview" || tab === "bookings") && (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">Appointments & Calendar</h2>
              </div>
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Ref</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-5 py-3">Time</th>
                    <th className="px-5 py-3">Fee</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-blue-700">{b.booking_code}</td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{b.customer_name}</div>
                        <div className="text-xs text-slate-500">{formatPhone(b.customer_phone_e164)}</div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">{b.service_name}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{formatDateTime(b.start_time, b.currency === "USD" ? "America/Chicago" : "Asia/Kolkata")}</td>
                      <td className="px-5 py-3 font-medium">{formatCurrency(b.price_amount, b.currency)}</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          b.status === "confirmed" || b.status === "rescheduled"
                            ? "bg-emerald-100 text-emerald-700"
                            : b.status === "cancelled"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                        }`}>
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "outbox" && (
            <div className="mt-6 space-y-3">
              {outbox.map((item) => (
                <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase text-emerald-700">{item.channel} → {formatPhone(item.recipient_phone)}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{item.status}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{item.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
