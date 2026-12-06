import {
  anomalies,
  apiKeys,
  auditLog,
  events,
  eventFunnel,
  getSeries,
  invoices,
  pipelines,
  plans,
  sessions,
  tenants,
  usageMeters,
  type AnalyticsEvent,
  type Anomaly,
  type ApiKey,
  type Invoice,
  type Pipeline,
  type Point,
  type RangeKey,
  type Session,
} from "./data";
import { formatCompact, formatMoney } from "./format";

/* ------------------------------------------------------------------ */
/* Environment                                                         */
/* ------------------------------------------------------------------ */

export type EnvironmentKey = "production" | "staging" | "sandbox";

export type EnvironmentMeta = {
  key: EnvironmentKey;
  label: string;
  short: string;
  region: string;
  factor: number;
  tenantCount: number;
  retention: number;
  nrr: number;
  p95: number;
  p99: number;
  errorRate: number;
  churn: number;
  newTenants: number;
  mrrDelta: string;
  nrrDelta: string;
  expansion: number;
  logoRetention: number;
  pops: number;
  uptime: string;
  tone: "mint" | "amber" | "indigo";
  status: string;
};

export const ENVIRONMENTS: EnvironmentMeta[] = [
  {
    key: "production", label: "Production (US-East & EU-Central)", short: "Production",
    region: "US-East · EU-Central", factor: 1, tenantCount: 1429, retention: 99.4,
    nrr: 118.4, p95: 14.2, p99: 18, errorRate: 0.012, churn: 3, newTenants: 84,
    mrrDelta: "+9.5%", nrrDelta: "+2.1%", expansion: 32.0, logoRetention: 97.8,
    pops: 14, uptime: "99.99", tone: "mint", status: "Operational",
  },
  {
    key: "staging", label: "Staging (US-West)", short: "Staging",
    region: "US-West", factor: 0.18, tenantCount: 86, retention: 97.1,
    nrr: 108.6, p95: 26.4, p99: 31, errorRate: 0.084, churn: 2, newTenants: 9,
    mrrDelta: "+6.2%", nrrDelta: "+1.4%", expansion: 21.4, logoRetention: 95.2,
    pops: 6, uptime: "99.92", tone: "amber", status: "Staging traffic",
  },
  {
    key: "sandbox", label: "Sandbox (EU-West)", short: "Sandbox",
    region: "EU-West", factor: 0.035, tenantCount: 12, retention: 93.5,
    nrr: 102.4, p95: 34.8, p99: 42, errorRate: 0.21, churn: 1, newTenants: 2,
    mrrDelta: "+2.8%", nrrDelta: "+0.6%", expansion: 12.6, logoRetention: 92.4,
    pops: 3, uptime: "99.4", tone: "indigo", status: "Sandbox",
  },
];

export const ENV_BY_KEY: Record<EnvironmentKey, EnvironmentMeta> = Object.fromEntries(
  ENVIRONMENTS.map((environment) => [environment.key, environment]),
) as Record<EnvironmentKey, EnvironmentMeta>;

export function getEnvironment(key: EnvironmentKey) {
  return ENV_BY_KEY[key] ?? ENV_BY_KEY.production;
}

/* ------------------------------------------------------------------ */
/* Range                                                               */
/* ------------------------------------------------------------------ */

export type CustomRange = { start: string; end: string };
export const DEFAULT_CUSTOM_RANGE: CustomRange = { start: "2026-09-01", end: "2026-11-20" };

const RANGE_FACTOR: Record<RangeKey, number> = {
  "1H": 0.0021,
  "24H": 0.041,
  "7D": 0.31,
  "30D": 1,
  Quarter: 2.84,
  Custom: 0.72,
};

const RANGE_LOAD: Record<RangeKey, number> = {
  "1H": 0.62,
  "24H": 0.81,
  "7D": 1,
  "30D": 1.08,
  Quarter: 1.18,
  Custom: 1.04,
};

const NRR_OFFSET: Record<RangeKey, number> = {
  "1H": -0.9,
  "24H": -0.6,
  "7D": -0.3,
  "30D": 0,
  Quarter: 0.5,
  Custom: 0,
};

const RANGE_ACTIVITY: Record<RangeKey, number> = {
  "1H": 0.24,
  "24H": 0.48,
  "7D": 0.74,
  "30D": 1,
  Quarter: 1,
  Custom: 1,
};

function getRangeActivity(range: RangeKey, custom: CustomRange) {
  return range === "Custom" ? clamp(getCustomDays(custom) / 30, 0.24, 1) : RANGE_ACTIVITY[range];
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function parseDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getCustomDays(custom: CustomRange) {
  const start = parseDate(custom.start);
  const end = parseDate(custom.end);
  if (!start || !end || end < start) return 30;
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
}

export function getRangeFactor(range: RangeKey, custom: CustomRange = DEFAULT_CUSTOM_RANGE) {
  return range === "Custom" ? clamp(getCustomDays(custom) / 30, 0.02, 4) : RANGE_FACTOR[range];
}

export function getRangeLoad(range: RangeKey) {
  return RANGE_LOAD[range];
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit" }).format(date);
}

export function getRangeCaption(range: RangeKey, custom: CustomRange = DEFAULT_CUSTOM_RANGE) {
  if (range === "Custom") {
    const start = parseDate(custom.start);
    const end = parseDate(custom.end);
    if (!start || !end) return "Custom window";
    return `${formatDate(start)} – ${formatDate(end)}, ${end.getFullYear()} · ${getCustomDays(custom)} days`;
  }
  return {
    "1H": "Last 60 minutes · 5m buckets",
    "24H": "Last 24 hours · 2h buckets",
    "7D": "Last 7 days · daily buckets",
    "30D": "October 2026 · 2-day buckets",
    Quarter: "Q4 2026 · weekly buckets",
    Custom: "Custom window",
  }[range];
}

/* ------------------------------------------------------------------ */
/* Series                                                              */
/* ------------------------------------------------------------------ */

function scalePoint(point: Point, environment: EnvironmentMeta, revenueFactor = 1): Point {
  return {
    ...point,
    volume: Math.max(1, Math.round(point.volume * environment.factor)),
    compute: Math.max(1, Math.round(point.compute * environment.factor)),
    anomalies: Math.max(0, Math.round(point.anomalies * (0.55 + environment.factor * 0.45))),
    revenue: Math.max(1, Math.round(point.revenue * environment.factor * revenueFactor)),
  };
}

export function getWorkspaceSeries(
  range: RangeKey,
  environmentKey: EnvironmentKey,
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
): Point[] {
  const environment = getEnvironment(environmentKey);
  if (range !== "Custom") {
    return getSeries(range).map((point) => scalePoint(point, environment));
  }

  const start = parseDate(custom.start) ?? parseDate(DEFAULT_CUSTOM_RANGE.start)!;
  const end = parseDate(custom.end) ?? parseDate(DEFAULT_CUSTOM_RANGE.end)!;
  const days = getCustomDays(custom);
  const base = getSeries("30D");
  const size = 12;
  return Array.from({ length: size }, (_, index) => {
    const pick = base[Math.round((index * (base.length - 1)) / (size - 1))];
    const date = new Date(start.getTime() + ((end.getTime() - start.getTime()) * index) / (size - 1));
    return scalePoint({ ...pick, label: formatDate(date) }, environment, days / 30);
  });
}

/* ------------------------------------------------------------------ */
/* KPIs / plans / stats                                                */
/* ------------------------------------------------------------------ */

export type WorkspaceKpi = {
  id: string;
  label: string;
  value: number;
  display: string;
  delta: string;
  deltaNote: string;
  accent: string;
  footer: [string, string][];
  spark: number[];
  bars?: boolean;
};

export function getWorkspaceKpis(
  range: RangeKey,
  environmentKey: EnvironmentKey,
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
): WorkspaceKpi[] {
  const environment = getEnvironment(environmentKey);
  const points = getWorkspaceSeries(range, environmentKey, custom);
  const rangeFactor = getRangeFactor(range, custom);
  const activity = getRangeActivity(range, custom);
  const mrr = Math.round(142850 * environment.factor);
  const arr = Math.round(1714200 * environment.factor);
  const windowRevenue = Math.max(1, Math.round(mrr * rangeFactor));
  const activeTenants = Math.max(1, Math.round(environment.tenantCount * activity));
  const nrrWindow = Math.round((environment.nrr + (range === "Custom" ? (getCustomDays(custom) / 30 - 1) * 0.25 : NRR_OFFSET[range])) * 10) / 10;
  const totalEvents = Math.round(849_200_000 * rangeFactor * environment.factor);

  return [
    {
      id: "mrr",
      label: "Recurring Revenue",
      value: windowRevenue,
      display: formatMoney(windowRevenue),
      delta: environment.mrrDelta,
      deltaNote: "selected window",
      accent: "mint",
      footer: [["MRR run rate", formatMoney(mrr)], ["ARR run rate", formatMoney(arr)]],
      spark: points.map((point) => point.revenue),
    },
    {
      id: "tenants",
      label: "Active Enterprise Tenants",
      value: activeTenants,
      display: activeTenants.toLocaleString("en-US"),
      delta: `+${Math.max(1, Math.round(environment.newTenants * activity))}`,
      deltaNote: "active in selected window",
      accent: "indigo",
      footer: [["Total tenants", environment.tenantCount.toLocaleString("en-US")], ["Retention", `${environment.retention}%`]],
      spark: points.map((_, index) => Math.max(1, Math.round(activeTenants * (0.78 + 0.22 * (index / Math.max(1, points.length - 1))) + Math.sin(index * 1.4 + activity * 9) * activeTenants * 0.05))),
      bars: true,
    },
    {
      id: "events",
      label: "Total Ingested Events",
      value: totalEvents,
      display: formatCompact(totalEvents, 1),
      delta: environment.key === "production" ? "+18.2%" : environment.key === "staging" ? "+12.7%" : "+4.1%",
      deltaNote: "vs. prior window",
      accent: "indigo",
      footer: [["Throughput", `${formatCompact(28400 * environment.factor, 1)} req/s`], ["p99 latency", `${environment.p99}ms`]],
      spark: points.map((point) => point.volume),
    },
    {
      id: "nrr",
      label: "Net Revenue Retention",
      value: nrrWindow,
      display: `${nrrWindow}%`,
      delta: environment.nrrDelta,
      deltaNote: "vs. prior window",
      accent: "mint",
      footer: [["Tier-1 Expansion", `${(environment.expansion + (nrrWindow - environment.nrr) * 2).toFixed(1)}%`], ["Logo retention", `${(environment.logoRetention + (nrrWindow - environment.nrr)).toFixed(1)}%`]],
      spark: points.map((_, index) => Math.max(1, Math.round(nrrWindow * (0.94 + 0.06 * Math.sin(index * 0.9 + rangeFactor * 5))))),
    },
  ];
}

export function getWorkspacePlans(environmentKey: EnvironmentKey) {
  const environment = getEnvironment(environmentKey);
  const scaled = plans.map((plan) => ({
    ...plan,
    amount: Math.round(plan.amount * environment.factor),
    tenants: Math.max(1, Math.round(plan.tenants * environment.factor)),
    acv: Math.round(plan.acv * environment.factor),
  }));
  const mrr = scaled.reduce((sum, plan) => sum + plan.amount, 0);
  return {
    plans: scaled,
    distribution: scaled.map((plan) => ({ name: plan.name, value: plan.amount, color: plan.color })),
    mrr,
    arr: mrr * 12,
    enterpriseAcv: scaled.find((plan) => plan.name === "Enterprise Scale")?.acv ?? 0,
  };
}

const PLAN_GROWTH: Record<RangeKey, [number, number, number]> = {
  "1H": [0.92, 1.06, 1.18],
  "24H": [0.96, 1.03, 1.1],
  "7D": [0.99, 1.01, 1.03],
  "30D": [1, 1, 1],
  Quarter: [1.05, 0.98, 0.9],
  Custom: [1, 1, 1],
};

export function getWorkspacePlanRevenue(
  environmentKey: EnvironmentKey,
  range: RangeKey = "30D",
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
) {
  const environment = getEnvironment(environmentKey);
  const growth = PLAN_GROWTH[range] ?? [1, 1, 1];
  const target = Math.max(1, Math.round(142850 * environment.factor * getRangeFactor(range, custom)));
  const weighted = plans.map((plan, index) => ({
    ...plan,
    amount: Math.max(1, Math.round(plan.amount * environment.factor * growth[index])),
    tenants: Math.max(1, Math.round(plan.tenants * environment.factor)),
    acv: Math.round(plan.acv * environment.factor),
  }));
  const weightedTotal = Math.max(1, weighted.reduce((sum, plan) => sum + plan.amount, 0));
  const scale = target / weightedTotal;
  const rows = weighted.map((plan) => ({ ...plan, amount: Math.max(1, Math.round(plan.amount * scale)) }));
  const total = rows.reduce((sum, plan) => sum + plan.amount, 0);
  const withShare = rows.map((plan) => ({ ...plan, pct: Math.round((plan.amount / Math.max(1, total)) * 100) }));
  return {
    rows: withShare,
    distribution: withShare.map((plan) => ({ name: plan.name, value: plan.amount, color: plan.color })),
    total,
    arr: total * 12,
    enterpriseAcv: withShare.find((plan) => plan.name === "Enterprise Scale")?.acv ?? 0,
  };
}

export function getWorkspaceSystemStats(
  range: RangeKey,
  environmentKey: EnvironmentKey,
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
) {
  const environment = getEnvironment(environmentKey);
  const points = getWorkspaceSeries(range, environmentKey, custom);
  const peak = Math.max(...points.map((point) => point.volume));
  const latencyOffset = range === "1H" ? 1.2 : range === "24H" ? 0.6 : range === "7D" ? 0.2 : range === "Quarter" ? -0.4 : range === "Custom" ? 0.1 : 0;
  const errorMultiplier = range === "1H" ? 1.45 : range === "24H" ? 1.2 : range === "7D" ? 1.06 : range === "Quarter" ? 0.94 : range === "Custom" ? 1.02 : 1;
  const latency = Math.round((environment.p95 + latencyOffset) * 10) / 10;
  const errorRate = Math.round(environment.errorRate * errorMultiplier * 1000) / 1000;
  return [
    {
      label: "Global Peak Ingest", value: formatCompact(peak, 1), unit: "req/s",
      note: environment.key === "production" ? "100% capacity clear" : `${environment.key === "staging" ? 38 : 72}% headroom`, tone: "mint",
    },
    {
      label: "Average Edge Latency", value: `${latency}`, unit: "ms",
      note: `${(latency + 2.4).toFixed(1)}ms SLO budget`, tone: "mint",
    },
    {
      label: "Edge Ingestion Error Rate", value: `${errorRate}`, unit: "%",
      note: `${(100 - errorRate).toFixed(3)}% success`, tone: "mint",
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Accounts / events / pipelines / billing / security                  */
/* ------------------------------------------------------------------ */

function healthShift(id: string, range: RangeKey, custom: CustomRange) {
  const seed = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const phase = range === "Custom" ? clamp(getCustomDays(custom) / 7, 1, 12) : ({ "1H": 1, "24H": 2, "7D": 3, "30D": 4, Quarter: 5 })[range];
  const amplitude = range === "Custom" ? 0.08 : range === "1H" ? 0.12 : range === "24H" ? 0.1 : range === "7D" ? 0.08 : range === "Quarter" ? 0.08 : 0;
  const offset = range === "Custom"
    ? clamp((getCustomDays(custom) / 30 - 1) * 0.6, -0.9, 0.45)
    : ({ "1H": -0.9, "24H": -0.5, "7D": -0.2, "30D": 0, Quarter: 0.3 })[range];
  return offset + Math.sin(seed * 0.7 + phase) * amplitude;
}

export function getWorkspaceTenants(
  environmentKey: EnvironmentKey,
  range: RangeKey = "30D",
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
) {
  const environment = getEnvironment(environmentKey);
  const subset = environment.key === "production" ? tenants : tenants.slice(0, environment.key === "staging" ? 8 : 3);
  const list = subset.map((tenant) => {
    const shift = healthShift(tenant.id, range, custom);
    const envHealth = tenant.health - (environment.key === "staging" ? 1.1 : environment.key === "sandbox" ? 2.4 : 0);
    return {
      ...tenant,
      region: environment.key === "production" ? tenant.region : environment.region,
      volume: Math.round(tenant.volume * environment.factor * 10) / 10,
      capacity: environment.key === "production" ? tenant.capacity : Math.max(12, Math.round(tenant.capacity * 0.58)),
      health: Math.min(99.9, Math.max(88, Math.round((envHealth + shift) * 10) / 10)),
      scores: {
        latency: Math.min(100, Math.max(0, Math.round(tenant.scores.latency + shift * 0.7))),
        errors: Math.min(100, Math.max(0, Math.round(tenant.scores.errors + shift * 0.7))),
        saturation: Math.min(100, Math.max(0, Math.round(tenant.scores.saturation + shift * 0.7))),
        support: Math.min(100, Math.max(0, Math.round(tenant.scores.support + shift * 0.7))),
      },
      spend: Math.max(1, Math.round(tenant.spend * environment.factor)),
      status: environment.key === "production" ? tenant.status : "Healthy",
      usage: {
        ...tenant.usage,
        ingest: Math.round(tenant.usage.ingest * environment.factor * 10) / 10,
        ingestLimit: Math.max(1, Math.round(tenant.usage.ingestLimit * environment.factor)),
        compute: Math.round(tenant.usage.compute * environment.factor),
        computeLimit: Math.max(1, Math.round(tenant.usage.computeLimit * environment.factor)),
        storage: Math.round(tenant.usage.storage * environment.factor * 10) / 10,
        storageLimit: Math.max(1, Math.round(tenant.usage.storageLimit * environment.factor)),
        seats: Math.max(1, Math.round(tenant.usage.seats * environment.factor)),
        seatLimit: Math.max(1, Math.round(tenant.usage.seatLimit * environment.factor)),
      },
    };
  });
  return { list, total: environment.tenantCount };
}

function anomalyMinutes(time: string) {
  if (time.endsWith("m ago")) return Number.parseInt(time, 10);
  if (time.endsWith("h ago")) return Number.parseInt(time, 10) * 60;
  if (time.endsWith("d ago")) return Number.parseInt(time, 10) * 1440;
  return 0;
}

export function getWorkspaceAnomalies(
  environmentKey: EnvironmentKey,
  range: RangeKey = "30D",
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
): Anomaly[] {
  const environment = getEnvironment(environmentKey);
  const windowMinutes = range === "Custom"
    ? getCustomDays(custom) * 1440
    : { "1H": 60, "24H": 1440, "7D": 10080, "30D": 43200, Quarter: 129600, Custom: 43200 }[range];
  const scoped = anomalies.filter((item) => anomalyMinutes(item.time) <= windowMinutes);
  if (environment.key === "production") return scoped;
  if (environment.key === "staging") {
    return scoped.filter((item) => item.id !== "an-4" && item.id !== "an-5").slice(0, 3).map((item) => ({ ...item, region: environment.region, detail: `${item.detail} Staging mirror.` }));
  }
  return scoped.filter((item) => item.severity === "INFO").slice(0, 2).map((item) => ({ ...item, region: environment.region, severity: "INFO", detail: `${item.detail} Sandbox replay.` }));
}

export function getWorkspaceEvents(environmentKey: EnvironmentKey): AnalyticsEvent[] {
  const environment = getEnvironment(environmentKey);
  const subset = environment.key === "production" ? events : events.slice(0, environment.key === "staging" ? 8 : 5);
  return subset.map((event) => ({
    ...event,
    count: Math.max(1, Math.round(event.count * environment.factor)),
    p95: event.p95 + (environment.key === "staging" ? 4 : environment.key === "sandbox" ? 9 : 0),
  }));
}

export function getWorkspaceFunnel(
  range: RangeKey,
  environmentKey: EnvironmentKey,
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
) {
  const factor = getRangeFactor(range, custom) * getEnvironment(environmentKey).factor;
  return eventFunnel.map((step) => ({ ...step, count: Math.max(1, Math.round(step.count * factor)) }));
}

function seeded(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function pipelineTrend(pipeline: Pipeline, range: RangeKey, environment: EnvironmentMeta, custom: CustomRange) {
  const rangeIndex = range === "Custom" ? 2 : ({ "1H": 0, "24H": 1, "7D": 2, "30D": 3, Quarter: 4 })[range];
  const count = range === "1H" ? 12 : range === "24H" ? 12 : range === "7D" ? 14 : 16;
  const base = Math.max(1, pipeline.throughput || Math.max(...pipeline.trend, 1)) * environment.factor;
  const waves = range === "1H" ? 5 : range === "24H" ? 3 : range === "7D" ? 2 : range === "Quarter" ? 1.2 : 1.6;
  const seed = [...pipeline.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) + rangeIndex * 17 + Math.round(getCustomDays(custom));
  return Array.from({ length: count }, (_, index) => {
    const t = index / (count - 1);
    const wave = Math.sin(t * Math.PI * waves + seed * 0.31) * 0.16;
    const drift = (t - 0.5) * (range === "Quarter" ? 0.3 : range === "1H" ? -0.12 : 0.12);
    return Math.max(1, Math.round(base * (0.82 + wave + drift + (seeded(seed + index * 1.7) - 0.5) * 0.12)));
  });
}

export function getWorkspacePipelines(
  environmentKey: EnvironmentKey,
  range: RangeKey = "30D",
  custom: CustomRange = DEFAULT_CUSTOM_RANGE,
): Pipeline[] {
  const environment = getEnvironment(environmentKey);
  const subset = environment.key === "production" ? pipelines : pipelines.slice(0, environment.key === "staging" ? 4 : 3);
  return subset.map((pipeline, index) => ({
    ...pipeline,
    region: environment.key === "production" ? pipeline.region : environment.region,
    throughput: Math.round(pipeline.throughput * environment.factor),
    p95: pipeline.p95 + (environment.key === "staging" ? 8 : environment.key === "sandbox" ? 16 : 0),
    errorRate: Math.round(pipeline.errorRate * (environment.key === "staging" ? 1.5 : environment.key === "sandbox" ? 2.2 : 1) * 1000) / 1000,
    status: environment.key === "sandbox" && index === 1 ? "degraded" : pipeline.status,
    trend: pipelineTrend(pipeline, range, environment, custom),
  }));
}

export function getWorkspaceInvoices(environmentKey: EnvironmentKey): Invoice[] {
  const environment = getEnvironment(environmentKey);
  const scaled = (invoice: Invoice) => ({ ...invoice, amount: Math.max(1, Math.round(invoice.amount * environment.factor)) });
  if (environment.key === "production") return invoices.map(scaled);
  const tenantIds = new Set(tenants.slice(0, environment.key === "staging" ? 8 : 3).map((tenant) => tenant.id));
  return invoices.filter((invoice) => tenantIds.has(invoice.tenantId)).map(scaled);
}

export function getWorkspaceUsage(environmentKey: EnvironmentKey) {
  const environment = getEnvironment(environmentKey);
  return usageMeters.map((meter) => {
    const used = Math.round(meter.used * environment.factor * 10) / 10;
    const limit = Math.max(1, Math.round(meter.limit * environment.factor * 10) / 10);
    const pct = Math.round((used / limit) * 1000) / 10;
    return { ...meter, used, limit, note: `${pct}% of committed ${meter.unit === "M" ? "volume" : "pool"}` };
  });
}

export function getWorkspaceChannels(environmentKey: EnvironmentKey) {
  const environment = getEnvironment(environmentKey);
  const base = [
    { id: "ach", name: "ACH transfer", share: 48, amount: 34200, count: 4, color: "var(--chart-1)" },
    { id: "wire", name: "Wire", share: 31, amount: 22100, count: 3, color: "var(--chart-2)" },
    { id: "card", name: "Corporate card", share: 21, amount: 14600, count: 5, color: "var(--chart-3)" },
  ];
  return base.map((channel) => ({
    ...channel,
    amount: Math.max(1, Math.round(channel.amount * environment.factor)),
    count: Math.max(1, Math.round(channel.count * environment.factor * 4)),
  }));
}

export function getWorkspaceSessions(environmentKey: EnvironmentKey): Session[] {
  const environment = getEnvironment(environmentKey);
  if (environment.key === "production") return sessions;
  return sessions.slice(0, environment.key === "staging" ? 3 : 2);
}

export function getWorkspaceApiKeys(environmentKey: EnvironmentKey): ApiKey[] {
  const environment = getEnvironment(environmentKey);
  return environment.key === "production" ? apiKeys : apiKeys.slice(0, environment.key === "staging" ? 3 : 2);
}

export function getWorkspaceAuditLog(environmentKey: EnvironmentKey) {
  const environment = getEnvironment(environmentKey);
  return environment.key === "production" ? auditLog : auditLog.slice(0, environment.key === "staging" ? 6 : 4);
}

/* ------------------------------------------------------------------ */
/* Shell live widgets                                                  */
/* ------------------------------------------------------------------ */

export function getBaseThroughput(environmentKey: EnvironmentKey) {
  return Math.round(14200 * getEnvironment(environmentKey).factor);
}

export function getWorkspaceTicker(environmentKey: EnvironmentKey) {
  const environment = getEnvironment(environmentKey);
  const region = environment.key === "production" ? "us-east" : environment.key === "staging" ? "us-west" : "eu-west";
  return [
    `${region} · ${formatCompact(getBaseThroughput(environmentKey), 1)} req/s`,
    `eu-central · p95 ${environment.p95}ms`,
    `ap-south · ${formatCompact(6200 * environment.factor, 1)} req/s`,
    `kafka lag ${environment.key === "production" ? "0.4s" : environment.key === "staging" ? "0.9s" : "1.8s"}`,
    `${environment.pops} edge POPs nominal`,
    `billing sync ${environment.key === "production" ? 31 : 48}s ago`,
    `schema v42 ${environment.key === "sandbox" ? "sandbox" : "live"}`,
    `0 critical incidents`,
  ];
}





