import type {
  AgentConfig,
  Appointment,
  AuthResponse,
  AvailabilitySlot,
  Business,
  BusinessHours,
  CallRecord,
  DashboardSummary,
  DemoBusinessPublic,
  FaqEntry,
  IntegrationsStatus,
  NotificationOutboxItem,
  ServiceItem,
  StaffMember,
} from "./types";

export interface ApiClientOptions {
  baseUrl: string;
  getToken?: () => string | null | Promise<string | null>;
}

export class VoiceAuraApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function createApiClient(options: ApiClientOptions) {
  const normalizedBase = options.baseUrl.replace(/\/+$/, "");

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = options.getToken ? await options.getToken() : null;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...((init.headers as Record<string, string>) || {}),
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${normalizedBase}${path}`, {
      ...init,
      headers,
    });

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        detail = body.detail || detail;
      } catch {
        // ignore JSON parse error
      }
      throw new VoiceAuraApiError(detail, res.status);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return res.json() as Promise<T>;
  }

  return {
    getBaseUrl: () => normalizedBase,
    getWsUrl: (path: string) => {
      const wsBase = normalizedBase
        .replace(/^https:\/\//, "wss://")
        .replace(/^http:\/\//, "ws://");
      return `${wsBase}${path}`;
    },

    // Public
    getDemoBusiness: () => request<DemoBusinessPublic>("/api/public/demo-business"),

    // Auth
    demoLogin: () =>
      request<AuthResponse>("/api/auth/demo", { method: "POST" }),
    login: (email: string, password: string) =>
      request<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    requestOtp: (phone_e164: string) =>
      request<{ sent: boolean; demo_otp: string }>("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone_e164 }),
      }),
    verifyOtp: (phone_e164: string, otp: string) =>
      request<AuthResponse>("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone_e164, otp }),
      }),
    me: () => request<{ user: AuthResponse["user"]; business: Business }>("/api/auth/me"),

    // Dashboard
    getDashboardSummary: () => request<DashboardSummary>("/api/dashboard/summary"),

    // Calls
    listCalls: (params?: { outcome?: string; search?: string }) => {
      const q = new URLSearchParams();
      if (params?.outcome && params.outcome !== "all") q.set("outcome", params.outcome);
      if (params?.search) q.set("search", params.search);
      const qs = q.toString();
      return request<CallRecord[]>(`/api/calls${qs ? `?${qs}` : ""}`);
    },
    getCall: (id: number) => request<CallRecord>(`/api/calls/${id}`),
    markCallFollowedUp: (id: number) =>
      request<CallRecord>(`/api/calls/${id}/followup`, { method: "POST" }),

    // Bookings & Availability
    listBookings: (date?: string) => {
      const qs = date ? `?date=${encodeURIComponent(date)}` : "";
      return request<Appointment[]>(`/api/bookings${qs}`);
    },
    getBooking: (id: number) => request<Appointment>(`/api/bookings/${id}`),
    createBooking: (payload: {
      service_id: number;
      staff_id?: number | null;
      customer_name: string;
      customer_phone_e164: string;
      start_time: string;
      notes?: string;
      language?: string;
    }) =>
      request<Appointment>("/api/bookings", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateBookingStatus: (id: number, status: Appointment["status"]) =>
      request<Appointment>(`/api/bookings/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    rescheduleBooking: (id: number, new_start_time: string) =>
      request<Appointment>(`/api/bookings/${id}/reschedule`, {
        method: "POST",
        body: JSON.stringify({ new_start_time }),
      }),
    cancelBooking: (id: number, reason?: string) =>
      request<Appointment>(`/api/bookings/${id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    getAvailability: (date: string, serviceId: number) =>
      request<AvailabilitySlot[]>(
        `/api/availability?date=${encodeURIComponent(date)}&service_id=${serviceId}`
      ),

    // Business Config
    getBusinessDetails: () =>
      request<{
        business: Business;
        hours: BusinessHours[];
        services: ServiceItem[];
        staff: StaffMember[];
        faqs: FaqEntry[];
        agent_config: AgentConfig;
      }>("/api/business"),
    updateBusiness: (patch: Partial<Business>) =>
      request<Business>("/api/business", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    updateAgentConfig: (patch: Partial<AgentConfig>) =>
      request<AgentConfig>("/api/agent-config", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    createService: (payload: Omit<ServiceItem, "id" | "currency">) =>
      request<ServiceItem>("/api/services", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteService: (id: number) =>
      request<void>(`/api/services/${id}`, { method: "DELETE" }),
    createFaq: (payload: Omit<FaqEntry, "id">) =>
      request<FaqEntry>("/api/faqs", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    deleteFaq: (id: number) =>
      request<void>(`/api/faqs/${id}`, { method: "DELETE" }),
    applyTemplate: (template: "clinic" | "salon" | "auto_service") =>
      request<{ applied: string; business: Business }>("/api/business/apply-template", {
        method: "POST",
        body: JSON.stringify({ template }),
      }),

    // Integrations
    getIntegrationsStatus: () => request<IntegrationsStatus>("/api/integrations/status"),
    getNotificationOutbox: () => request<NotificationOutboxItem[]>("/api/integrations/outbox"),
  };
}
