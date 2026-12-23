import type { RegionCode } from "./types";

export interface PricingTier {
  id: "starter" | "growth" | "scale";
  name: string;
  tagline: string;
  highlighted?: boolean;
  monthlyINR: number;
  monthlyUSD: number;
  includedMinutesIN: number;
  includedMinutesUS: number;
  approxCallsIN: number;
  approxCallsUS: number;
  numbersIncluded: string;
  overagePerMinINR: number;
  overagePerMinUSD: number;
  features: string[];
  cta: string;
}

export const ANNUAL_DISCOUNT_PERCENT = 20;
export const INDIA_GST_PERCENT = 18;

/**
 * Market-matched pricing (aligned with US competitors like Dialzara / Upfirst & IN turnkey SMB suites).
 * India: Starter ₹5,999 / Growth ₹14,999 / Scale ₹39,999 (350 / 1,000 / 3,000 mins).
 * US:    Starter $149   / Growth $299    / Scale $699    (350 / 900 / 2,500 mins).
 */
export const PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For single-location clinics, salons, and local service teams",
    monthlyINR: 5999,
    monthlyUSD: 149,
    includedMinutesIN: 350,
    includedMinutesUS: 350,
    approxCallsIN: 140,
    approxCallsUS: 140,
    numbersIncluded: "1 Plivo number (IN or US)",
    overagePerMinINR: 9,
    overagePerMinUSD: 0.3,
    features: [
      "24/7 inbound AI voice receptionist",
      "English, Hindi & Hinglish (or EN/ES for US)",
      "Real-time appointment booking & rescheduling",
      "Built-in calendar + .ics feed (Apple/Google/Outlook)",
      "iOS & Android owner dashboard app",
      "Call transcripts, summaries & tool-call logs",
    ],
    cta: "Start 14-day free trial",
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For busy practices & service desks with high daily call volume",
    highlighted: true,
    monthlyINR: 14999,
    monthlyUSD: 299,
    includedMinutesIN: 1000,
    includedMinutesUS: 900,
    approxCallsIN: 400,
    approxCallsUS: 360,
    numbersIncluded: "2 Plivo numbers + failover",
    overagePerMinINR: 8,
    overagePerMinUSD: 0.25,
    features: [
      "Everything in Starter",
      "Two-way Google Calendar sync",
      "Automated WhatsApp & SMS booking confirmations",
      "Custom FAQs, services & multi-staff schedules",
      "Smart human escalation & urgent call transfer",
      "After-hours & overflow call-forwarding rules",
    ],
    cta: "Choose Growth",
  },
  {
    id: "scale",
    name: "Scale",
    tagline: "For multi-branch brands, hospitals, franchises & enterprises",
    monthlyINR: 39999,
    monthlyUSD: 699,
    includedMinutesIN: 3000,
    includedMinutesUS: 2500,
    approxCallsIN: 1200,
    approxCallsUS: 1000,
    numbersIncluded: "5 numbers / multi-location",
    overagePerMinINR: 7,
    overagePerMinUSD: 0.2,
    features: [
      "Everything in Growth",
      "Regional Indian languages pack (Sarvam AI ready)",
      "Priority low-latency routing (India & US edges)",
      "Unlimited team seats & role permissions",
      "Custom webhooks, CRM & API access",
      "Dedicated onboarding & SLA support",
    ],
    cta: "Contact sales",
  },
];

export const COMPARISON_ROWS: Array<{
  feature: string;
  starter: string;
  growth: string;
  scale: string;
}> = [
  { feature: "Included AI voice mins (IN / US)", starter: "350 / 350 mo", growth: "1,000 / 900 mo", scale: "3,000 / 2,500 mo" },
  { feature: "Plivo phone numbers (IN / US)", starter: "1", growth: "2 + failover", scale: "5+ (multi-site)" },
  { feature: "Streaming ASR/TTS & Gemini tool calling", starter: "Included", growth: "Included", scale: "Priority routing" },
  { feature: "Hinglish & regional languages (Sarvam-ready)", starter: "EN + HI/Hinglish", growth: "EN + HI/Hinglish + ES", scale: "Full 10+ languages" },
  { feature: "iOS & Android dashboard app", starter: "Included", growth: "Included", scale: "Unlimited seats" },
  { feature: "Calendar sync (.ics / Google Calendar)", starter: ".ics feed", growth: "Google + .ics", scale: "Multi-staff + API" },
  { feature: "WhatsApp / SMS confirmations", starter: "Add-on", growth: "Included", scale: "Custom templates" },
  { feature: "Human handoff & urgent escalation", starter: "Callback alert", growth: "Live transfer", scale: "Custom routing" },
  { feature: "Recording consent disclosure (DPDP / TCPA)", starter: "Included", growth: "Included", scale: "Custom retention" },
];

export function getDisplayPrice(
  tier: PricingTier,
  region: RegionCode,
  annual: boolean
): number {
  const base = region === "IN" ? tier.monthlyINR : tier.monthlyUSD;
  if (!annual) return base;
  return Math.round(base * (1 - ANNUAL_DISCOUNT_PERCENT / 100));
}

export function getIncludedMinutes(tier: PricingTier, region: RegionCode): number {
  return region === "IN" ? tier.includedMinutesIN : tier.includedMinutesUS;
}

export function getApproxCalls(tier: PricingTier, region: RegionCode): number {
  return region === "IN" ? tier.approxCallsIN : tier.approxCallsUS;
}

export function getOverageRate(tier: PricingTier, region: RegionCode): number {
  return region === "IN" ? tier.overagePerMinINR : tier.overagePerMinUSD;
}
