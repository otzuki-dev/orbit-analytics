/**
 * Deterministic demo data for the ORBIT analytics workspace.
 * Every value is fixed at module load so server and client renders match.
 */

import { asset } from "./asset";

export type RangeKey = "1H" | "24H" | "7D" | "30D" | "Quarter" | "Custom";
export const RANGES: RangeKey[] = ["1H", "24H", "7D", "30D", "Quarter", "Custom"];

export type Point = {
  label: string;
  volume: number;
  compute: number;
  anomalies: number;
  revenue: number;
};

export type Tier = "Enterprise Scale" | "Scale Pro" | "Growth" | "Starter";
export type AccountStatus = "Expanding" | "Healthy" | "Rate-limited";

export type Contact = { name: string; role: string; email: string };

export type Tenant = {
  id: string;
  name: string;
  domain: string;
  region: string;
  tier: Tier;
  /** telemetry volume in millions of requests (30D) */
  volume: number;
  capacity: number;
  health: number;
  spend: number;
  status: AccountStatus;
  mark: string;
  owner: Contact & { avatar: string };
  since: string;
  trend: number[];
  usage: { ingest: number; ingestLimit: number; compute: number; computeLimit: number; storage: number; storageLimit: number; seats: number; seatLimit: number };
  scores: { latency: number; errors: number; saturation: number; support: number };
};

const AVATAR = {
  sarah: asset("/images/customers_accounts_orbit-1.jpg"),
  marcus: asset("/images/customers_accounts_orbit-2.jpg"),
  elena: asset("/images/executive_overview_orbit-1.jpg"),
  dev: asset("/images/executive_overview_orbit_polished_ui-1.jpg"),
  maya: asset("/images/billing_invoices_orbit-1.jpg"),
};

export const CURRENT_USER = {
  name: "Sarah Chen",
  role: "CTO / Admin",
  email: "sarah.chen@orbit.dev",
  avatar: AVATAR.sarah,
};

export const WORKSPACES = [
  { id: "ws-prod", name: "Orbit Labs", plan: "Enterprise Scale", region: "US-East & EU-Central" },
  { id: "ws-staging", name: "Orbit Staging", plan: "Scale Pro", region: "US-West" },
  { id: "ws-sandbox", name: "Orbit Sandbox", plan: "Growth", region: "EU-West" },
];

export type NavItem = { href: string; label: string; icon: string; badge?: string };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Workspace",
    items: [
      { href: "/", label: "Executive Overview", icon: "grid" },
      { href: "/analytics", label: "Analytics & Events", icon: "activity" },
      { href: "/customers", label: "Customers & Accounts", icon: "users" },
    ],
  },
  {
    title: "Telemetry",
    items: [{ href: "/pipelines", label: "Ingestion Pipelines", icon: "flow", badge: "2" }],
  },
  {
    title: "Trust",
    items: [{ href: "/security", label: "Security & Access", icon: "shield" }],
  },
  {
    title: "Commercial",
    items: [{ href: "/billing", label: "Billing & Invoices", icon: "card" }],
  },
  {
    title: "Account",
    items: [{ href: "/settings", label: "Settings", icon: "settings" }],
  },
];

/* ------------------------------------------------------------------ */
/* Time series                                                         */
/* ------------------------------------------------------------------ */

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type RangeMeta = {
  n: number;
  seed: number;
  peak: number;
  base: number;
  labels: string[];
  rhythm: number;
};

const META: Record<RangeKey, RangeMeta> = {
  "1H": {
    n: 13,
    seed: 41,
    peak: 18400,
    base: 12400,
    rhythm: 1.1,
    labels: Array.from({ length: 13 }, (_, i) => `${17 + Math.floor(i / 12)}:${String((i % 12) * 5).padStart(2, "0")}`),
  },
  "24H": {
    n: 12,
    seed: 77,
    peak: 40100,
    base: 26800,
    rhythm: 2.2,
    labels: Array.from({ length: 12 }, (_, i) => `${String(i * 2).padStart(2, "0")}:00`),
  },
  "7D": {
    n: 7,
    seed: 19,
    peak: 41200,
    base: 31200,
    rhythm: 1.7,
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
  "30D": {
    n: 15,
    seed: 83,
    peak: 42100,
    base: 27400,
    rhythm: 1.9,
    labels: ["Oct 01", "Oct 03", "Oct 05", "Oct 07", "Oct 09", "Oct 12", "Oct 14", "Oct 16", "Oct 18", "Oct 21", "Oct 23", "Oct 24", "Oct 26", "Oct 28", "Oct 30"],
  },
  Quarter: {
    n: 13,
    seed: 53,
    peak: 44600,
    base: 29100,
    rhythm: 1.35,
    labels: Array.from({ length: 13 }, (_, i) => `W${i + 1}`),
  },
  Custom: {
    n: 9,
    seed: 97,
    peak: 39800,
    base: 24600,
    rhythm: 1.2,
    labels: ["Sep 01", "Sep 11", "Sep 21", "Oct 01", "Oct 11", "Oct 21", "Oct 31", "Nov 10", "Nov 20"],
  },
};

function shape(n: number, seed: number, rhythm: number, base: number, peak: number, forcedPeak?: number) {
  const rand = lcg(seed);
  const raw: number[] = [];
  for (let i = 0; i < n; i++) {
    const wave = 0.62 + 0.26 * Math.sin(i * rhythm + seed) + (rand() - 0.46) * 0.22;
    raw.push(Math.max(0.12, wave));
  }
  const max = Math.max(...raw);
  const values = raw.map((v) => Math.round((v / max) * peak * 0.94 + base * 0.06));
  if (forcedPeak !== undefined) values[forcedPeak] = peak;
  return values;
}

export function getSeries(range: RangeKey): Point[] {
  const m = META[range];
  const volume = shape(m.n, m.seed, m.rhythm, m.base, m.peak, range === "30D" ? 11 : undefined);
  const rand = lcg(m.seed + 11);
  const dayCount = range === "30D" ? 29 : range === "Quarter" ? 90 : range === "7D" ? 7 : 1;
  return volume.map((v, i) => {
    const compute = Math.round(v * 0.0175 + 120 + rand() * 90);
    const anomalies = Math.max(0, Math.round((v / m.peak) * 5 + (rand() - 0.55) * 3));
    const revenue = Math.round((v / m.peak) * 11840 + 2900 + rand() * 820) * (range === "1H" ? 1 : Math.max(1, Math.round(30 / m.n)));
    return {
      label: m.labels[i],
      volume: v,
      compute,
      anomalies,
      revenue: Math.round(revenue * (dayCount > 1 ? 1 : 0.08)),
    };
  });
}

export const rangeCaption: Record<RangeKey, string> = {
  "1H": "Last 60 minutes · 5m buckets",
  "24H": "Last 24 hours · 2h buckets",
  "7D": "Last 7 days · daily buckets",
  "30D": "October 2026 · 2-day buckets",
  Quarter: "Q4 2026 · weekly buckets",
  Custom: "Sep 01 – Nov 20 · custom window",
};

/* ------------------------------------------------------------------ */
/* KPIs                                                                */
/* ------------------------------------------------------------------ */

export const kpis = [
  {
    id: "mrr",
    label: "Monthly Recurring Revenue",
    value: 142850,
    display: "$142,850",
    delta: "+9.5%",
    deltaNote: "+$12.4k MoM",
    accent: "mint",
    footer: [["ARR Run Rate", "$1.71M"], ["Net new MRR", "+$12,400"]],
    spark: [22, 24, 23, 27, 29, 28, 33, 36, 35, 39, 43, 41, 46, 49],
  },
  {
    id: "tenants",
    label: "Active Enterprise Tenants",
    value: 1429,
    display: "1,429",
    delta: "+84 wk",
    deltaNote: "99.4% retained",
    accent: "indigo",
    footer: [["Retention Cohort", "99.4%"], ["Churned this week", "3 accounts"]],
    spark: [34, 38, 36, 42, 48, 46, 52, 55, 61, 58, 66, 71, 78, 86],
    bars: true,
  },
  {
    id: "events",
    label: "Total Ingested Events",
    value: 849200000,
    display: "849.2M",
    delta: "+18.2%",
    deltaNote: "vs. prior period",
    accent: "indigo",
    footer: [["Throughput", "28.4k req/s"], ["p99 latency", "18ms"]],
    spark: [30, 27, 34, 22, 38, 32, 44, 41, 52, 48, 56, 61, 58, 66],
  },
  {
    id: "nrr",
    label: "Net Revenue Retention",
    value: 118.4,
    display: "118.4%",
    delta: "+2.1%",
    deltaNote: "Top decile",
    accent: "mint",
    footer: [["Tier-1 Expansion", "32.0%"], ["Logo retention", "97.8%"]],
    spark: [28, 30, 27, 33, 31, 36, 34, 39, 41, 38, 44, 46, 45, 51],
  },
];

export const systemStats = [
  { label: "Global Peak Ingest", value: "42.1k", unit: "req/s", note: "100% capacity clear", tone: "mint" },
  { label: "Average Edge Latency", value: "14.2", unit: "ms", note: "2.4ms under SLA", tone: "mint" },
  { label: "Edge Ingestion Error Rate", value: "0.012", unit: "%", note: "99.988% success", tone: "mint" },
];

/* ------------------------------------------------------------------ */
/* Plans / ARR                                                         */
/* ------------------------------------------------------------------ */

export const plans = [
  { name: "Enterprise Scale", amount: 82400, pct: 58, color: "var(--chart-1)", tenants: 312, acv: 38400 },
  { name: "Growth", amount: 42100, pct: 29, color: "var(--chart-3)", tenants: 688, acv: 8400 },
  { name: "Starter", amount: 18350, pct: 13, color: "var(--muted)", tenants: 429, acv: 2100 },
];

export const planDistribution = [
  { name: "Enterprise Scale", value: 82400, color: "var(--chart-1)" },
  { name: "Growth", value: 42100, color: "var(--chart-3)" },
  { name: "Starter", value: 18350, color: "var(--muted)" },
];

export const mrrTotal = 142850;
export const arrTotal = 1714200;

/* ------------------------------------------------------------------ */
/* Tenants                                                             */
/* ------------------------------------------------------------------ */

function wave(seed: number, n = 12): number[] {
  const rand = lcg(seed);
  return Array.from({ length: n }, (_, i) => Math.round(38 + i * 1.6 + Math.sin(i + seed) * 12 + rand() * 10));
}

export const tenants: Tenant[] = [
  {
    id: "tn-vercel", name: "Vercel Inc.", domain: "vercel.com", region: "US-East", tier: "Enterprise Scale",
    volume: 142.4, capacity: 71, health: 99.8, spend: 14200, status: "Expanding", mark: "V",
    owner: { name: "Elena Vasquez", role: "VP Platform", email: "elena@vercel.com", avatar: AVATAR.elena },
    since: "Mar 2023", trend: wave(3),
    usage: { ingest: 142.4, ingestLimit: 200, compute: 1840, computeLimit: 2400, storage: 38.2, storageLimit: 50, seats: 184, seatLimit: 200 },
    scores: { latency: 99, errors: 100, saturation: 82, support: 97 },
  },
  {
    id: "tn-supabase", name: "Supabase Storage", domain: "supabase.com", region: "Multi-Region", tier: "Enterprise Scale",
    volume: 98.1, capacity: 49, health: 99.9, spend: 9800, status: "Healthy", mark: "S",
    owner: { name: "Marcus Webb", role: "Head of Infra", email: "marcus@supabase.com", avatar: AVATAR.marcus },
    since: "Jan 2023", trend: wave(9),
    usage: { ingest: 98.1, ingestLimit: 200, compute: 1420, computeLimit: 2400, storage: 31.5, storageLimit: 50, seats: 142, seatLimit: 200 },
    scores: { latency: 98, errors: 100, saturation: 61, support: 96 },
  },
  {
    id: "tn-databricks", name: "Databricks Lakehouse", domain: "databricks.com", region: "US-West", tier: "Enterprise Scale",
    volume: 84.2, capacity: 92, health: 94.1, spend: 16400, status: "Rate-limited", mark: "D",
    owner: { name: "Priya Raman", role: "Director SRE", email: "priya@databricks.com", avatar: AVATAR.sarah },
    since: "Sep 2022", trend: wave(15),
    usage: { ingest: 184.2, ingestLimit: 200, compute: 2380, computeLimit: 2400, storage: 47.9, storageLimit: 50, seats: 196, seatLimit: 200 },
    scores: { latency: 78, errors: 91, saturation: 96, support: 88 },
  },
  {
    id: "tn-retool", name: "Retool Core", domain: "retool.com", region: "EU-Central", tier: "Scale Pro",
    volume: 64.5, capacity: 64, health: 98.7, spend: 7200, status: "Healthy", mark: "R",
    owner: { name: "Tomas Lindqvist", role: "Staff Engineer", email: "tomas@retool.com", avatar: AVATAR.dev },
    since: "Feb 2024", trend: wave(21),
    usage: { ingest: 64.5, ingestLimit: 120, compute: 940, computeLimit: 1600, storage: 19.8, storageLimit: 30, seats: 96, seatLimit: 120 },
    scores: { latency: 96, errors: 99, saturation: 66, support: 94 },
  },
  {
    id: "tn-ramp", name: "Ramp Financial", domain: "ramp.com", region: "Global Ingress", tier: "Enterprise Scale",
    volume: 58.9, capacity: 58, health: 99.6, spend: 8900, status: "Expanding", mark: "R",
    owner: { name: "Dana Okafor", role: "VP Engineering", email: "dana@ramp.com", avatar: AVATAR.sarah },
    since: "Apr 2023", trend: wave(27),
    usage: { ingest: 58.9, ingestLimit: 160, compute: 820, computeLimit: 2000, storage: 14.2, storageLimit: 40, seats: 74, seatLimit: 160 },
    scores: { latency: 97, errors: 100, saturation: 54, support: 98 },
  },
  {
    id: "tn-stripe", name: "Stripe Atlas", domain: "stripe.com", region: "Global Ingress", tier: "Enterprise Scale",
    volume: 76.1, capacity: 76, health: 99.5, spend: 15800, status: "Expanding", mark: "S",
    owner: { name: "Nina Alvarez", role: "Eng Manager", email: "nina@stripe.com", avatar: AVATAR.elena },
    since: "Nov 2021", trend: wave(33),
    usage: { ingest: 76.1, ingestLimit: 150, compute: 1180, computeLimit: 2200, storage: 28.4, storageLimit: 45, seats: 168, seatLimit: 200 },
    scores: { latency: 99, errors: 99, saturation: 74, support: 95 },
  },
  {
    id: "tn-notion", name: "Notion Labs", domain: "notion.so", region: "EU-West", tier: "Enterprise Scale",
    volume: 67.8, capacity: 67, health: 97.4, spend: 11600, status: "Healthy", mark: "N",
    owner: { name: "Jonas Meyer", role: "Platform Lead", email: "jonas@notion.so", avatar: AVATAR.dev },
    since: "Jun 2023", trend: wave(39),
    usage: { ingest: 67.8, ingestLimit: 140, compute: 1040, computeLimit: 1800, storage: 24.1, storageLimit: 36, seats: 132, seatLimit: 160 },
    scores: { latency: 91, errors: 97, saturation: 69, support: 92 },
  },
  {
    id: "tn-linear", name: "Linear Systems", domain: "linear.app", region: "US-East", tier: "Scale Pro",
    volume: 44.2, capacity: 44, health: 99.2, spend: 6400, status: "Healthy", mark: "L",
    owner: { name: "Bea Fontaine", role: "CTO", email: "bea@linear.app", avatar: AVATAR.sarah },
    since: "Aug 2023", trend: wave(45),
    usage: { ingest: 44.2, ingestLimit: 100, compute: 690, computeLimit: 1200, storage: 11.6, storageLimit: 24, seats: 68, seatLimit: 100 },
    scores: { latency: 98, errors: 99, saturation: 47, support: 95 },
  },
  {
    id: "tn-figma", name: "Figma Cloud", domain: "figma.com", region: "US-West", tier: "Scale Pro",
    volume: 38.6, capacity: 39, health: 96.2, spend: 5900, status: "Rate-limited", mark: "F",
    owner: { name: "Owen Park", role: "Infra Manager", email: "owen@figma.com", avatar: AVATAR.marcus },
    since: "Oct 2023", trend: wave(51),
    usage: { ingest: 38.6, ingestLimit: 100, compute: 610, computeLimit: 1200, storage: 9.4, storageLimit: 24, seats: 54, seatLimit: 100 },
    scores: { latency: 84, errors: 94, saturation: 81, support: 89 },
  },
  {
    id: "tn-loom", name: "Loom Video", domain: "loom.com", region: "Multi-Region", tier: "Scale Pro",
    volume: 32.9, capacity: 33, health: 97.9, spend: 4600, status: "Healthy", mark: "L",
    owner: { name: "Grace Kim", role: "Engineering Lead", email: "grace@loom.com", avatar: AVATAR.maya },
    since: "Jan 2024", trend: wave(57),
    usage: { ingest: 32.9, ingestLimit: 100, compute: 470, computeLimit: 1200, storage: 8.1, storageLimit: 24, seats: 47, seatLimit: 100 },
    scores: { latency: 95, errors: 98, saturation: 41, support: 93 },
  },
  {
    id: "tn-clay", name: "Clay Studio", domain: "clay.com", region: "EU-Central", tier: "Growth",
    volume: 26.4, capacity: 27, health: 98.1, spend: 3800, status: "Healthy", mark: "C",
    owner: { name: "Lars Meyer", role: "Head of Growth", email: "lars@clay.com", avatar: AVATAR.dev },
    since: "Mar 2024", trend: wave(63),
    usage: { ingest: 26.4, ingestLimit: 80, compute: 380, computeLimit: 900, storage: 6.2, storageLimit: 18, seats: 38, seatLimit: 80 },
    scores: { latency: 96, errors: 99, saturation: 32, support: 91 },
  },
  {
    id: "tn-height", name: "Height HQ", domain: "height.app", region: "US-East", tier: "Growth",
    volume: 21.3, capacity: 21, health: 91.8, spend: 2950, status: "Rate-limited", mark: "H",
    owner: { name: "Ivan Petrov", role: "Lead Developer", email: "ivan@height.app", avatar: AVATAR.marcus },
    since: "Jun 2024", trend: wave(69),
    usage: { ingest: 21.3, ingestLimit: 24, compute: 310, computeLimit: 900, storage: 5.4, storageLimit: 18, seats: 31, seatLimit: 80 },
    scores: { latency: 72, errors: 88, saturation: 92, support: 84 },
  },
  {
    id: "tn-ashby", name: "Ashby Recruiting", domain: "ashbyhq.com", region: "EU-West", tier: "Growth",
    volume: 18.2, capacity: 18, health: 93.5, spend: 3200, status: "Rate-limited", mark: "A",
    owner: { name: "Ruth Bennett", role: "Ops Director", email: "ruth@ashbyhq.com", avatar: AVATAR.elena },
    since: "Sep 2024", trend: wave(75),
    usage: { ingest: 18.2, ingestLimit: 24, compute: 280, computeLimit: 900, storage: 4.1, storageLimit: 18, seats: 22, seatLimit: 80 },
    scores: { latency: 77, errors: 90, saturation: 88, support: 86 },
  },
  {
    id: "tn-miro", name: "Miro Boards", domain: "miro.com", region: "Global Ingress", tier: "Enterprise Scale",
    volume: 51.4, capacity: 52, health: 99.1, spend: 9100, status: "Healthy", mark: "M",
    owner: { name: "Sven Holst", role: "VP Infrastructure", email: "sven@miro.com", avatar: AVATAR.dev },
    since: "Dec 2022", trend: wave(81),
    usage: { ingest: 51.4, ingestLimit: 120, compute: 760, computeLimit: 1600, storage: 17.8, storageLimit: 36, seats: 118, seatLimit: 160 },
    scores: { latency: 97, errors: 99, saturation: 58, support: 94 },
  },
];

export const totalTenants = 1429;

/* ------------------------------------------------------------------ */
/* Anomalies                                                           */
/* ------------------------------------------------------------------ */

export type Severity = "HIGH" | "WARN" | "INFO" | "CRITICAL";

export type Anomaly = {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  service: string;
  time: string;
  metric: string;
  region: string;
};

export const anomalies: Anomaly[] = [
  {
    id: "an-1", severity: "HIGH", title: "Rate Limit Warning Threshold",
    detail: "EU-Central auth-proxy throttled 420 unauthorized bursts.", service: "auth-proxy-eu-2",
    time: "2m ago", metric: "429 responses · 4.8× baseline", region: "EU-Central",
  },
  {
    id: "an-2", severity: "INFO", title: "Kafka Ingestion Autoscaled",
    detail: "Partition workers scaled from 12 to 24 nodes to handle load.", service: "kafka-ingest-worker",
    time: "14m ago", metric: "Lag 0.4s · 24 workers", region: "US-East",
  },
  {
    id: "an-3", severity: "WARN", title: "Databricks egress near quota",
    detail: "Tenant at 92% of committed monthly telemetry volume.", service: "tenant-databricks",
    time: "38m ago", metric: "184.2M / 200M requests", region: "US-West",
  },
  {
    id: "an-4", severity: "INFO", title: "Edge certificate rotated",
    detail: "Wildcard certificate renewed across 14 edge POPs.", service: "edge-tls-manager",
    time: "1h ago", metric: "0 failed handshakes", region: "Global",
  },
  {
    id: "an-5", severity: "INFO", title: "Schema registry synced",
    detail: "Three event schemas promoted to production.", service: "schema-registry",
    time: "1h ago", metric: "v42 · 3 schemas", region: "US-East",
  },
  {
    id: "an-6", severity: "HIGH", title: "Spike in webhook retries",
    detail: "Delivery retries 6.2× baseline for billing webhooks.", service: "webhook-dispatcher",
    time: "2h ago", metric: "1,284 retries", region: "Multi-Region",
  },
];

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export type EventKind = "api" | "auth" | "billing" | "ingest" | "security";

export type AnalyticsEvent = {
  id: string;
  name: string;
  kind: EventKind;
  count: number;
  delta: number;
  p95: number;
  volumeShare: number;
  payload: Record<string, unknown>;
};

export const events: AnalyticsEvent[] = [
  {
    id: "ev-1", name: "api.request.completed", kind: "api", count: 128400000, delta: 12.4, p95: 18, volumeShare: 100,
    payload: { event_id: "evt_9f27ac41", tenant: "vercel", route: "/v1/telemetry/ingest", status: 200, latency_ms: 14, region: "us-east-1", edge_pop: "iad1", bytes: 4821 },
  },
  {
    id: "ev-2", name: "telemetry.batch.ingested", kind: "ingest", count: 96400000, delta: 18.2, p95: 22, volumeShare: 75,
    payload: { event_id: "evt_31bd07e9", tenant: "supabase", batch_size: 500, accepted: 500, rejected: 0, partition: 12, compression: "zstd", lag_ms: 340 },
  },
  {
    id: "ev-3", name: "auth.session.created", kind: "auth", count: 61200000, delta: 4.8, p95: 26, volumeShare: 48,
    payload: { event_id: "evt_7cc19a3d", tenant: "stripe", method: "sso/saml", idp: "okta", mfa: true, session_ttl_s: 28800, ip: "34.82.19.44" },
  },
  {
    id: "ev-4", name: "billing.invoice.paid", kind: "billing", count: 18400000, delta: 9.1, p95: 41, volumeShare: 14,
    payload: { event_id: "evt_5a0e88f2", tenant: "ramp", invoice_id: "INV-2026-0141", amount: 8900, currency: "usd", method: "ach", period: "2026-10" },
  },
  {
    id: "ev-5", name: "pipeline.stage.retried", kind: "ingest", count: 12840000, delta: -3.6, p95: 88, volumeShare: 10,
    payload: { event_id: "evt_c40d11ba", pipeline: "core-telemetry-ingest", stage: "validate", attempt: 2, max_attempts: 5, reason: "schema_mismatch" },
  },
  {
    id: "ev-6", name: "security.key.rotated", kind: "security", count: 8640000, delta: 21.7, p95: 33, volumeShare: 7,
    payload: { event_id: "evt_2b7f90c6", key_id: "key_live_8f21", actor: "sarah.chen@orbit.dev", scope: "ingest:write", rotated_by: "policy/90d" },
  },
  {
    id: "ev-7", name: "webhook.delivery.failed", kind: "api", count: 6420000, delta: 6.2, p95: 112, volumeShare: 5,
    payload: { event_id: "evt_f19a3c07", endpoint: "https://hooks.databricks.com/orbit", status: 504, attempt: 4, next_retry_s: 120, signature: "sha256" },
  },
  {
    id: "ev-8", name: "tenant.provisioned", kind: "billing", count: 4210000, delta: 14.3, p95: 64, volumeShare: 3,
    payload: { event_id: "evt_88ce12a4", tenant: "linear", plan: "scale_pro", seats: 68, region: "us-east", trial_days: 0, auto_scaled: true },
  },
  {
    id: "ev-9", name: "rate_limit.threshold.hit", kind: "security", count: 2980000, delta: 2.1, p95: 9, volumeShare: 2,
    payload: { event_id: "evt_66a0bd31", tenant: "databricks", limit: 200000000, used: 184200000, threshold_pct: 92, notified: ["ops@databricks.com"] },
  },
  {
    id: "ev-10", name: "export.job.completed", kind: "api", count: 1840000, delta: 8.7, p95: 240, volumeShare: 1,
    payload: { event_id: "evt_04fa7d92", job_id: "exp_9d21", format: "parquet", rows: 18240000, size_mb: 842, duration_s: 214, destination: "s3://orbit-exports" },
  },
];

export const eventFunnel = [
  { label: "Docs page viewed", count: 1842000, pct: 100 },
  { label: "Signup started", count: 486000, pct: 26.4 },
  { label: "Workspace created", count: 312400, pct: 17.0 },
  { label: "Ingestion connected", count: 184200, pct: 10.0 },
  { label: "First 1k events", count: 121800, pct: 6.6 },
  { label: "Paid conversion", count: 42600, pct: 2.3 },
];

/* ------------------------------------------------------------------ */
/* Pipelines                                                           */
/* ------------------------------------------------------------------ */

export type PipelineStatus = "healthy" | "degraded" | "paused";

export type Pipeline = {
  id: string;
  name: string;
  region: string;
  status: PipelineStatus;
  throughput: number;
  p95: number;
  errorRate: number;
  trend: number[];
  lastEvent: string;
  owner: string;
  stages: { name: string; latency: number; status: "ok" | "warn" }[];
};

export const pipelines: Pipeline[] = [
  {
    id: "pl-core", name: "Core Telemetry Ingest", region: "US-East", status: "healthy", throughput: 14200,
    p95: 18, errorRate: 0.012, trend: wave(12, 16), lastEvent: "12s ago", owner: "Platform Ingestion",
    stages: [
      { name: "Edge gateway", latency: 2, status: "ok" },
      { name: "Decode", latency: 4, status: "ok" },
      { name: "Schema validate", latency: 6, status: "ok" },
      { name: "Enrich", latency: 3, status: "ok" },
      { name: "Kafka append", latency: 2, status: "ok" },
      { name: "Warehouse sink", latency: 1, status: "ok" },
    ],
  },
  {
    id: "pl-eu", name: "EU Auth Proxy", region: "EU-Central", status: "degraded", throughput: 4820,
    p95: 64, errorRate: 0.284, trend: wave(24, 16), lastEvent: "4s ago", owner: "Identity Platform",
    stages: [
      { name: "Edge gateway", latency: 4, status: "ok" },
      { name: "Token introspection", latency: 28, status: "warn" },
      { name: "Rate limiter", latency: 18, status: "warn" },
      { name: "Session mint", latency: 9, status: "ok" },
      { name: "Audit append", latency: 5, status: "ok" },
    ],
  },
  {
    id: "pl-billing", name: "Billing Settlement", region: "Multi-Region", status: "healthy", throughput: 940,
    p95: 41, errorRate: 0.004, trend: wave(36, 16), lastEvent: "31s ago", owner: "Revenue Systems",
    stages: [
      { name: "Usage rollup", latency: 12, status: "ok" },
      { name: "Rating engine", latency: 14, status: "ok" },
      { name: "Invoice draft", latency: 9, status: "ok" },
      { name: "Payment intent", latency: 6, status: "ok" },
    ],
  },
  {
    id: "pl-edge", name: "Edge Analytics Rollup", region: "Global Ingress", status: "healthy", throughput: 8600,
    p95: 22, errorRate: 0.018, trend: wave(48, 16), lastEvent: "8s ago", owner: "Edge Compute",
    stages: [
      { name: "Edge gateway", latency: 3, status: "ok" },
      { name: "Aggregation", latency: 8, status: "ok" },
      { name: "Sketch merge", latency: 6, status: "ok" },
      { name: "Timescale write", latency: 5, status: "ok" },
    ],
  },
  {
    id: "pl-warehouse", name: "Warehouse Compaction", region: "US-West", status: "paused", throughput: 0,
    p95: 0, errorRate: 0, trend: wave(60, 16), lastEvent: "22m ago", owner: "Data Platform",
    stages: [
      { name: "Partition scan", latency: 0, status: "ok" },
      { name: "Compaction", latency: 0, status: "ok" },
      { name: "Manifest commit", latency: 0, status: "ok" },
    ],
  },
  {
    id: "pl-audit", name: "Audit Log Replicator", region: "EU-West", status: "degraded", throughput: 2100,
    p95: 128, errorRate: 0.412, trend: wave(72, 16), lastEvent: "3s ago", owner: "Trust Engineering",
    stages: [
      { name: "Journal tail", latency: 6, status: "ok" },
      { name: "Signature check", latency: 12, status: "ok" },
      { name: "Cross-region copy", latency: 96, status: "warn" },
      { name: "Cold store write", latency: 14, status: "ok" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Security                                                            */
/* ------------------------------------------------------------------ */

export type Session = {
  id: string; device: string; browser: string; ip: string; location: string; lastActive: string; current: boolean; trusted: boolean;
};

export const sessions: Session[] = [
  { id: "ses-8842", device: "MacBook Pro 16", browser: "Chrome 141", ip: "82.19.44.102", location: "San Francisco, US", lastActive: "Active now", current: true, trusted: true },
  { id: "ses-8841", device: "iPad Pro", browser: "Safari 19", ip: "82.19.44.118", location: "San Francisco, US", lastActive: "12m ago", current: false, trusted: true },
  { id: "ses-8836", device: "ThinkPad X1", browser: "Firefox 148", ip: "91.204.18.7", location: "Berlin, DE", lastActive: "2h ago", current: false, trusted: true },
  { id: "ses-8829", device: "iPhone 17", browser: "Safari 19", ip: "172.58.9.31", location: "Austin, US", lastActive: "6h ago", current: false, trusted: false },
  { id: "ses-8814", device: "Unknown device", browser: "Chrome 139", ip: "45.61.220.14", location: "Singapore, SG", lastActive: "2d ago", current: false, trusted: false },
];

export type ApiKey = {
  id: string; name: string; prefix: string; secret: string; scopes: string[]; created: string; lastUsed: string; status: "active" | "revoked";
};

export const apiKeys: ApiKey[] = [
  { id: "key-1", name: "Production ingest", prefix: "key_live_8f21", secret: "key_live_8f21_a94c7e0d36b148f2", scopes: ["ingest:write", "schema:read"], created: "Aug 12, 2026", lastUsed: "4s ago", status: "active" },
  { id: "key-2", name: "Billing worker", prefix: "key_live_31ba", secret: "key_live_31ba_77de91c0aa5824fd", scopes: ["billing:write", "usage:read"], created: "Jun 03, 2026", lastUsed: "31s ago", status: "active" },
  { id: "key-3", name: "Terraform controller", prefix: "key_live_04fe", secret: "key_live_04fe_2c8b40f19de77a63", scopes: ["tenants:admin"], created: "Mar 28, 2026", lastUsed: "2h ago", status: "active" },
  { id: "key-4", name: "Legacy webhook relay", prefix: "key_live_9cc2", secret: "key_live_9cc2_5a11e0d4b7c93821", scopes: ["ingest:write"], created: "Jan 09, 2025", lastUsed: "14d ago", status: "revoked" },
];

export const auditLog = [
  { id: "aud-1", severity: "HIGH" as Severity, title: "Rate limit threshold breached", detail: "auth-proxy-eu-2 returned 420 unauthorized bursts in 60s.", actor: "system", service: "auth-proxy-eu-2", time: "2m ago" },
  { id: "aud-2", severity: "INFO" as Severity, title: "API key rotated", detail: "Production ingest key rotated by policy 90d.", actor: "policy/90d", service: "key_live_8f21", time: "9m ago" },
  { id: "aud-3", severity: "WARN" as Severity, title: "Untrusted session created", detail: "New session from Singapore, SG — MFA satisfied.", actor: "sarah.chen@orbit.dev", service: "ses-8814", time: "22m ago" },
  { id: "aud-4", severity: "INFO" as Severity, title: "Access policy updated", detail: "Require hardware MFA for admin roles enabled.", actor: "sarah.chen@orbit.dev", service: "policy/mfa", time: "48m ago" },
  { id: "aud-5", severity: "CRITICAL" as Severity, title: "Webhook signature mismatch", detail: "4 deliveries rejected from hooks.databricks.com.", actor: "edge-gateway", service: "webhook-dispatcher", time: "1h ago" },
  { id: "aud-6", severity: "INFO" as Severity, title: "SCIM sync completed", detail: "188 users synced from Okta, 2 deprovisioned.", actor: "scim-worker", service: "okta/saml", time: "2h ago" },
  { id: "aud-7", severity: "WARN" as Severity, title: "Egress quota at 92%", detail: "Databricks tenant approaching committed volume.", actor: "quota-monitor", service: "tenant-databricks", time: "3h ago" },
  { id: "aud-8", severity: "INFO" as Severity, title: "SSO configuration verified", detail: "SAML metadata re-validated for Orbit Labs.", actor: "sarah.chen@orbit.dev", service: "okta/saml", time: "5h ago" },
  { id: "aud-9", severity: "INFO" as Severity, title: "Session revoked", detail: "Stale Chrome 138 session on Windows 10 closed.", actor: "system", service: "ses-8798", time: "8h ago" },
  { id: "aud-10", severity: "HIGH" as Severity, title: "Impossible travel detected", detail: "Berlin → Singapore within 40 minutes; challenge issued.", actor: "risk-engine", service: "ses-8814", time: "11h ago" },
];

export const accessPolicies = [
  { id: "pol-mfa", name: "Require hardware MFA", desc: "Admin and billing roles require a FIDO2 authenticator.", enabled: true, level: "Enforced" },
  { id: "pol-ip", name: "IP allowlist for admin", desc: "Restrict admin API access to the corporate CIDR blocks.", enabled: true, level: "Enforced" },
  { id: "pol-sso", name: "SAML SSO only", desc: "Disable password sign-in for workspace members.", enabled: true, level: "Enforced" },
  { id: "pol-rotate", name: "90-day key rotation", desc: "Automatically rotate live API keys every 90 days.", enabled: true, level: "Automated" },
  { id: "pol-travel", name: "Impossible travel challenge", desc: "Step-up authentication on anomalous geo velocity.", enabled: true, level: "Monitoring" },
  { id: "pol-export", name: "Restrict raw event export", desc: "Only owners may export unmasked event payloads.", enabled: false, level: "Advisory" },
];

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

export type Invoice = {
  id: string; tenant: string; tenantId: string; amount: number; period: string;
  status: "Paid" | "Open" | "Overdue" | "Void"; issued: string; due: string; method: string;
};

export const invoices: Invoice[] = [
  { id: "INV-2026-0142", tenant: "Vercel Inc.", tenantId: "tn-vercel", amount: 14200, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "ACH" },
  { id: "INV-2026-0141", tenant: "Ramp Financial", tenantId: "tn-ramp", amount: 8900, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "Wire" },
  { id: "INV-2026-0140", tenant: "Databricks Lakehouse", tenantId: "tn-databricks", amount: 16400, period: "Oct 2026", status: "Open", issued: "Nov 01, 2026", due: "Dec 01, 2026", method: "Wire" },
  { id: "INV-2026-0139", tenant: "Stripe Atlas", tenantId: "tn-stripe", amount: 15800, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "Card" },
  { id: "INV-2026-0138", tenant: "Notion Labs", tenantId: "tn-notion", amount: 11600, period: "Oct 2026", status: "Overdue", issued: "Oct 01, 2026", due: "Oct 31, 2026", method: "ACH" },
  { id: "INV-2026-0137", tenant: "Supabase Storage", tenantId: "tn-supabase", amount: 9800, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "ACH" },
  { id: "INV-2026-0136", tenant: "Miro Boards", tenantId: "tn-miro", amount: 9100, period: "Oct 2026", status: "Open", issued: "Nov 01, 2026", due: "Dec 01, 2026", method: "Wire" },
  { id: "INV-2026-0135", tenant: "Retool Core", tenantId: "tn-retool", amount: 7200, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "Card" },
  { id: "INV-2026-0134", tenant: "Linear Systems", tenantId: "tn-linear", amount: 6400, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "ACH" },
  { id: "INV-2026-0133", tenant: "Figma Cloud", tenantId: "tn-figma", amount: 5900, period: "Oct 2026", status: "Overdue", issued: "Oct 01, 2026", due: "Oct 31, 2026", method: "Card" },
  { id: "INV-2026-0132", tenant: "Loom Video", tenantId: "tn-loom", amount: 4600, period: "Oct 2026", status: "Paid", issued: "Nov 01, 2026", due: "Nov 15, 2026", method: "Card" },
  { id: "INV-2026-0131", tenant: "Ashby Recruiting", tenantId: "tn-ashby", amount: 3200, period: "Sep 2026", status: "Void", issued: "Oct 01, 2026", due: "Oct 31, 2026", method: "Card" },
];

export const usageMeters = [
  { id: "um-events", label: "Ingested events", used: 849.2, limit: 1200, unit: "M", note: "70.8% of committed volume" },
  { id: "um-compute", label: "Compute units", used: 18420, limit: 24000, unit: "CU", note: "76.8% of committed pool" },
  { id: "um-storage", label: "Hot storage", used: 38.2, limit: 50, unit: "TB", note: "11.8 TB remaining" },
  { id: "um-seats", label: "Enterprise seats", used: 184, limit: 200, unit: "", note: "16 seats available" },
];

/* ------------------------------------------------------------------ */
/* Search index                                                        */
/* ------------------------------------------------------------------ */

export type SearchEntry = { id: string; label: string; meta: string; group: "Tenants" | "Events" | "Invoices" | "Navigate"; href: string; keywords: string };

export const searchIndex: SearchEntry[] = [
  { id: "nav-home", label: "Executive Overview", meta: "Revenue, telemetry, accounts", group: "Navigate", href: "/", keywords: "dashboard home overview revenue" },
  { id: "nav-analytics", label: "Analytics & Events", meta: "Event stream, funnel, payloads", group: "Navigate", href: "/analytics", keywords: "analytics events stream funnel" },
  { id: "nav-customers", label: "Customers & Accounts", meta: "Tenants, health, contacts", group: "Navigate", href: "/customers", keywords: "customers accounts tenants" },
  { id: "nav-pipelines", label: "Ingestion Pipelines", meta: "Throughput, latency, stages", group: "Navigate", href: "/pipelines", keywords: "pipelines ingestion telemetry kafka" },
  { id: "nav-security", label: "Security & Access", meta: "Sessions, keys, audit", group: "Navigate", href: "/security", keywords: "security access keys audit sessions" },
  { id: "nav-billing", label: "Billing & Invoices", meta: "MRR, usage, invoices", group: "Navigate", href: "/billing", keywords: "billing invoices mrr arr payments" },
  { id: "nav-settings", label: "Settings", meta: "Profile, appearance, workspace", group: "Navigate", href: "/settings", keywords: "settings profile theme appearance workspace notifications" },
  ...tenants.map<SearchEntry>((t) => ({
    id: t.id, label: t.name, meta: `${t.domain} · ${t.region} · ${t.tier}`, group: "Tenants",
    href: `/customers#${t.id}`, keywords: `${t.domain} ${t.region} ${t.tier} ${t.owner.name}`,
  })),
  ...events.map<SearchEntry>((e) => ({
    id: e.id, label: e.name, meta: `${e.kind} · ${(e.count / 1e6).toFixed(1)}M events`, group: "Events",
    href: `/analytics#${e.id}`, keywords: `${e.kind} ${e.name}`,
  })),
  ...invoices.map<SearchEntry>((i) => ({
    id: i.id, label: i.id, meta: `${i.tenant} · ${i.period} · ${i.status}`, group: "Invoices",
    href: `/billing#${i.id}`, keywords: `${i.tenant} ${i.status} ${i.period}`,
  })),
];

export const tickerItems = [
  "us-east · 14.2k req/s",
  "eu-central · p95 18ms",
  "ap-south · 6.2k req/s",
  "kafka lag 0.4s",
  "14 edge POPs nominal",
  "billing sync 31s ago",
  "schema v42 live",
  "0 critical incidents",
];
