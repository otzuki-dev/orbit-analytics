"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type Anomaly,
  type Tenant,
} from "@/lib/data";
import {
  getEnvironment,
  getRangeCaption,
  getRangeFactor,
  getWorkspaceAnomalies,
  getWorkspaceInvoices,
  getWorkspaceKpis,
  getWorkspacePlans,
  getWorkspaceSeries,
  getWorkspaceSystemStats,
  getWorkspaceTenants,
} from "@/lib/workspace";
import { formatCompact, formatMoney } from "@/lib/format";
import { AreaChart, BarSpark, Donut, Sparkline } from "@/components/Chart";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { Modal, Segmented, useCopy } from "@/components/ui";
import { useWorkspace, WorkspaceControls } from "@/components/Workspace";
import styles from "./Overview.module.css";

type Mode = "volume" | "compute" | "anomalies";
type Tab = "top" | "value" | "health";
type SortKey = "name" | "volume" | "health" | "spend";

const MODE_META: Record<Mode, { label: string; primary: string; secondary: string; unit: string; baselineLabel: string }> = {
  volume: { label: "Volume (Req/s)", primary: "Gross Ingestion Rate", secondary: "Billed Settlement Target", unit: "req/s", baselineLabel: "Baseline Threshold" },
  compute: { label: "Compute (CU)", primary: "Provisioned Compute", secondary: "Billed Compute Units", unit: "CU", baselineLabel: "Committed Capacity" },
  anomalies: { label: "Anomalies", primary: "Detected Anomalies", secondary: "Auto-remediated", unit: "events", baselineLabel: "Alert Threshold" },
};

const TABS: { value: Tab; label: string }[] = [
  { value: "top", label: "Top Ingest" },
  { value: "value", label: "High Value" },
  { value: "health", label: "Health Critical" },
];

export function OverviewView() {
  const { range, environment, customRange } = useWorkspace();
  const [mode, setMode] = useState<Mode>("volume");
  const [exported, setExported] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState<Anomaly | null>(null);

  const environmentMeta = getEnvironment(environment);
  const rangeCaption = getRangeCaption(range, customRange);
  const points = useMemo(() => getWorkspaceSeries(range, environment, customRange), [range, environment, customRange]);
  const workspaceKpis = useMemo(() => getWorkspaceKpis(range, environment, customRange), [range, environment, customRange]);
  const planData = useMemo(() => getWorkspacePlans(environment), [environment]);
  const planRows = useMemo(() => planData.plans.map((plan) => ({ ...plan, amount: Math.round(plan.amount * getRangeFactor(range, customRange)) })), [planData, range, customRange]);
  const planWindowTotal = planRows.reduce((sum, plan) => sum + plan.amount, 0);
  const stats = useMemo(() => getWorkspaceSystemStats(range, environment, customRange), [range, environment, customRange]);
  const anomalyList = useMemo(() => getWorkspaceAnomalies(environment, range, customRange), [environment, range, customRange]);
  const openAnomalies = anomalyList.filter((item) => item.severity === "HIGH" || item.severity === "CRITICAL").length;
  const modeMeta = MODE_META[mode];

  const chartData = useMemo(() => {
    const primary = points.map((p) => (mode === "volume" ? p.volume : mode === "compute" ? p.compute : p.anomalies));
    const secondary = points.map((p, i) => {
      if (mode === "volume") return Math.round(p.volume * (0.74 + 0.05 * Math.sin(i * 1.7)));
      if (mode === "compute") return Math.round(p.compute * (0.68 + 0.07 * Math.cos(i)));
      return Math.round(p.anomalies * 0.6);
    });
    const peak = Math.max(...primary);
    return {
      primary,
      secondary,
      peak,
      baseline: Math.round(peak * 0.58),
      format: (n: number) => (mode === "anomalies" ? String(Math.round(n)) : formatCompact(n)),
    };
  }, [points, mode]);

  const peakIndex = chartData.primary.indexOf(chartData.peak);

  const exportCsv = () => {
    const rows = [
      ["bucket", "volume_req_s", "compute_cu", "anomalies", "revenue_usd"],
      ...points.map((p) => [p.label, p.volume, p.compute, p.anomalies, p.revenue]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `orbit-overview-${environment}-${range.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 2200);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Executive Overview"
        badge={`${environmentMeta.short} cluster`}
        description={`Real-time telemetry, revenue performance and system throughput across the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <WorkspaceControls />
        <button type="button" className="btn btnPrimary" onClick={exportCsv}>
          <Icon name="download" size={14} />
          <span aria-live="polite">{exported ? "Exported" : "Export Report"}</span>
        </button>
      </PageHeader>

      {/* KPI grid */}
      <section className={styles.kpiGrid} aria-label="Key performance indicators">
        {workspaceKpis.map((kpi) => (
          <article key={kpi.id} className={`card ${styles.kpiCard}`}>
            <div className={styles.kpiTop}>
              <span className={`eyebrow ${styles.kpiLabel}`}>{kpi.label}</span>
              <span className={kpi.delta.startsWith("+") ? "pill pillGood" : "pill pillBad"}>
                <Icon name={kpi.delta.startsWith("+") ? "arrowUpRight" : "chevronDown"} size={11} />
                {kpi.delta}
              </span>
            </div>
            <div className={styles.metricRow}>
              <strong className={`num ${styles.metric}`}>{kpi.display}</strong>
              <span className={styles.deltaNote}>{kpi.deltaNote}</span>
            </div>
            <div className={styles.sparkWrap}>
              {kpi.bars ? (
                <BarSpark data={kpi.spark} accent="var(--primary)" ariaLabel={`${kpi.label} weekly growth`} />
              ) : (
                <Sparkline
                  data={kpi.spark}
                  color={kpi.accent === "mint" ? "var(--mint)" : "var(--primary-soft)"}
                  ariaLabel={`${kpi.label} trend`}
                />
              )}
            </div>
            <div className={styles.kpiFoot}>
              {kpi.footer.map(([label, value]) => (
                <span key={label}>
                  {label}: <strong>{value}</strong>
                </span>
              ))}
            </div>
          </article>
        ))}
      </section>

      {/* Charts + side stack */}
      <div className={styles.mainGrid}>
        <section className={`card ${styles.chartCard}`} aria-labelledby="revenue-chart-title">
          <div className={styles.chartHead}>
            <div>
              <h2 id="revenue-chart-title" className="cardTitle">Revenue &amp; Telemetry Dynamics</h2>
              <p className="cardSub">Correlation between raw API consumption spikes and billed compute units</p>
            </div>
            <Segmented
              ariaLabel="Chart series"
              value={mode}
              onChange={setMode}
              options={(Object.keys(MODE_META) as Mode[]).map((m) => ({ value: m, label: MODE_META[m].label }))}
            />
          </div>

          <div className={styles.chartBody}>
            <div className={styles.legend}>
              <span className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: "var(--chart-1)", boxShadow: "0 0 6px color-mix(in srgb, var(--chart-1) 70%, transparent)" }} />
                {modeMeta.primary}
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendDot} style={{ background: "var(--chart-2)", boxShadow: "0 0 6px color-mix(in srgb, var(--chart-2) 70%, transparent)" }} />
                {modeMeta.secondary}
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendDash} />
                {modeMeta.baselineLabel}
              </span>
              <span className={styles.peakNote}>
                Peak: {chartData.format(chartData.peak)} {modeMeta.unit} ({points[peakIndex]?.label})
              </span>
            </div>

            <AreaChart
              labels={points.map((p) => p.label)}
              series={[
                { key: "primary", label: modeMeta.primary, color: "var(--chart-1)", data: chartData.primary },
                { key: "secondary", label: modeMeta.secondary, color: "var(--chart-2)", data: chartData.secondary },
              ]}
              baseline={{ value: chartData.baseline, label: modeMeta.baselineLabel }}
              peak={mode === "volume"}
              unit={modeMeta.unit}
              format={chartData.format}
              height={238}
              ariaLabel={`Revenue and telemetry dynamics, ${rangeCaption}`}
              tooltipCaption={() => rangeCaption}
            />

            <div className={styles.subStats}>
              {stats.map((stat) => (
                <div key={stat.label} className={styles.subStat}>
                  <span className="eyebrow">{stat.label}</span>
                  <strong className="num">
                    {stat.value} <small>{stat.unit}</small>
                  </strong>
                  <span className={styles.subNote}>
                    <Icon name="check" size={10} /> {stat.note}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className={styles.sideStack}>
          <section className="card" aria-labelledby="plan-title">
            <div className={styles.planHead}>
              <div>
                <h2 id="plan-title" className="cardTitle">Plan Revenue Distribution</h2>
                <p className="cardSub">Revenue in the selected window by subscription tier</p>
              </div>
              <Link href="/billing" className="btnIcon" aria-label="Open billing plans">
                <Icon name="more" size={16} />
              </Link>
            </div>
            <div className={styles.donutRow}>
              <Donut segments={planRows.map((plan) => ({ name: plan.name, value: plan.amount, color: plan.color }))} centerValue={planWindowTotal >= 1000 ? `$${(planWindowTotal / 1000).toFixed(1)}k` : formatMoney(planWindowTotal)} centerLabel="Window Total" size={140} />
              <div className={styles.planLegend}>
                {planRows.map((plan) => (
                  <div key={plan.name} className={styles.planRow}>
                    <div className={styles.planTop}>
                      <span>
                        <span className={styles.planDot} style={{ background: plan.color }} />
                        {plan.name}
                      </span>
                      <strong className="num">
                        {formatMoney(plan.amount)} <span>({plan.pct}%)</span>
                      </strong>
                    </div>
                    <div className="barTrack">
                      <div className="barFill" style={{ width: `${plan.pct}%`, background: plan.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.planFoot}>
              <span>Enterprise ACV: <strong className="num">{formatMoney(planData.enterpriseAcv)}/yr</strong></span>
              <Link href="/billing" className="link">
                Tier Config <Icon name="arrowRight" size={12} />
              </Link>
            </div>
          </section>

          <section className={`card ${styles.streamCard}`} aria-labelledby="stream-title">
            <div className={styles.streamHead}>
              <h2 id="stream-title" className="cardTitle">
                <Icon name="shield" size={15} />
                Anomaly &amp; Security Stream
              </h2>
              <span className={`pill ${openAnomalies ? "pillWarn" : "pillGood"}`}><span className="dot" />{openAnomalies ? `${openAnomalies} open` : "All Systems Nominal"}</span>
            </div>
            <div className={styles.streamList}>
              {anomalyList.slice(0, 2).map((item) => (
                <div key={item.id} className={styles.streamItem}>
                  <div className={styles.streamMain}>
                    <span className={item.severity === "HIGH" ? styles.sevHigh : item.severity === "WARN" ? styles.sevWarn : styles.sevInfo}>
                      <Icon name={item.severity === "INFO" ? "info" : "warning"} size={14} />
                    </span>
                    <div>
                      <div className={styles.streamTitleRow}>
                        <strong>{item.title}</strong>
                        <span className={`pill ${item.severity === "HIGH" ? "pillBad" : item.severity === "WARN" ? "pillWarn" : "pillIndigo"}`}>
                          {item.severity}
                        </span>
                      </div>
                      <p>{item.detail}</p>
                      <span className={styles.streamMeta}>Service: {item.service} · {item.time}</span>
                    </div>
                  </div>
                  <div className={styles.streamActions}>
                    <button type="button" className="btn" onClick={() => setSelectedAnomaly(item)} aria-haspopup="dialog">
                      Inspect
                    </button>
                    <Link href="/pipelines" className="btn">
                      Metrics
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.streamFoot}>
              <Link href="/security" className="link">
                View Full Audit &amp; Event Log <Icon name="arrowRight" size={12} />
              </Link>
            </div>
          </section>
        </div>
      </div>

      <AccountsTable />

      <Modal
        open={selectedAnomaly !== null}
        onClose={() => setSelectedAnomaly(null)}
        title={selectedAnomaly?.title ?? "Anomaly"}
        subtitle={selectedAnomaly ? `${selectedAnomaly.severity} · ${selectedAnomaly.time} · ${selectedAnomaly.region}` : undefined}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setSelectedAnomaly(null)}>Close</button>
            <Link href="/security" className="btn btnPrimary">Open audit log <Icon name="arrowRight" size={13} /></Link>
          </>
        }
      >
        {selectedAnomaly && (
          <>
            <p style={{ marginBottom: 12 }}>{selectedAnomaly.detail}</p>
            <dl className={styles.metaList}>
              <div><dt>Service</dt><dd className="mono">{selectedAnomaly.service}</dd></div>
              <div><dt>Metric</dt><dd className="mono">{selectedAnomaly.metric}</dd></div>
              <div><dt>Region</dt><dd>{selectedAnomaly.region}</dd></div>
              <div><dt>Detected</dt><dd>{selectedAnomaly.time}</dd></div>
            </dl>
          </>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Accounts table                                                      */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 5;

function AccountsTable() {
  const router = useRouter();
  const { range, environment, customRange } = useWorkspace();
  const { list: accounts, total } = useMemo(() => getWorkspaceTenants(environment, range, customRange), [environment, range, customRange]);
  const environmentInvoices = useMemo(() => getWorkspaceInvoices(environment), [environment]);
  const environmentFactor = getEnvironment(environment).factor;
  const rangeFactor = getRangeFactor(range, customRange);
  const rowVolume = (tenant: Tenant) => tenant.volume * rangeFactor;
  const rowSpend = (tenant: Tenant) => tenant.spend * rangeFactor;
  const rowCapacity = (tenant: Tenant) => tenant.capacity * rangeFactor;
  const capacityLabel = (pct: number) => (pct < 1 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`);
  const capacityWidth = (pct: number) => `${Math.max(2, Math.min(100, pct))}%`;
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("top");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "volume", dir: "desc" });
  const [page, setPage] = useState(0);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const { copied, copy } = useCopy();

  useEffect(() => {
    if (!menuFor) return;
    const onDown = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest("[data-row-menu]")) setMenuFor(null);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuFor(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuFor]);

  const rows = useMemo(() => {
    let list = accounts.filter((t) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return `${t.name} ${t.domain} ${t.region} ${t.owner.name}`.toLowerCase().includes(q);
    });
    if (tab === "value") list = list.filter((t) => t.spend >= 8000 * environmentFactor);
    if (tab === "health") list = list.filter((t) => t.health < 97);
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sort.key === "name") return a.name.localeCompare(b.name) * dir;
      if (sort.key === "volume") return (rowVolume(a) - rowVolume(b)) * dir;
      if (sort.key === "spend") return (rowSpend(a) - rowSpend(b)) * dir;
      return (a[sort.key] - b[sort.key]) * dir;
    });
  }, [accounts, query, tab, sort, rangeFactor, environmentFactor]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const onSort = (key: SortKey) => {
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
    setPage(0);
  };

  const ariaSort = (key: SortKey) =>
    sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none";

  const invoiceFor = (tenant: Tenant) => environmentInvoices.find((inv) => inv.tenantId === tenant.id)?.id;

  return (
    <section className={`card ${styles.accountsCard}`} aria-labelledby="accounts-title">
      <div className={styles.accountsHead}>
        <div>
          <h2 id="accounts-title" className="cardTitle">Top Enterprise Accounts by Consumption</h2>
          <p className="cardSub">Billing commitments, throughput saturation, and service health scores</p>
        </div>
        <div className={styles.accountsTools}>
          <div className="searchWrap">
            <Icon name="search" size={13} />
            <input
              className="input"
              type="search"
              placeholder="Filter clusters or tenants…"
              aria-label="Filter accounts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <Segmented
            ariaLabel="Account filter"
            value={tab}
            onChange={(value) => {
              setTab(value);
              setPage(0);
            }}
            options={TABS}
          />
          <Link href="/customers" className="link">
            All Accounts ({total.toLocaleString("en-US")}) <Icon name="arrowRight" size={12} />
          </Link>
        </div>
      </div>

      <div className="tableScroll">
        <table className="data">
          <thead>
            <tr>
              <th scope="col" aria-sort={ariaSort("name")}>
                <button type="button" onClick={() => onSort("name")}>Enterprise Tenant <Icon name="sort" size={10} /></button>
              </th>
              <th scope="col">Tier Plan</th>
              <th scope="col" aria-sort={ariaSort("volume")}>
                <button type="button" onClick={() => onSort("volume")}>Telemetry Vol ({range}) <Icon name="sort" size={10} /></button>
              </th>
              <th scope="col" aria-sort={ariaSort("health")}>
                <button type="button" onClick={() => onSort("health")}>Health ({range}) <Icon name="sort" size={10} /></button>
              </th>
              <th scope="col" className="right" aria-sort={ariaSort("spend")}>
                <button type="button" onClick={() => onSort("spend")}>Spend ({range}) <Icon name="sort" size={10} /></button>
              </th>
              <th scope="col" className="center">Status</th>
              <th scope="col" className="right">Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((tenant) => (
              <tr key={tenant.id}>
                <td>
                  <div className={styles.tenantCell}>
                    <span className="mark" aria-hidden="true">{tenant.mark}</span>
                    <div className={styles.tenantText}>
                      <Link href={`/customers#${tenant.id}`} className={styles.tenantName}>{tenant.name}</Link>
                      <span>{tenant.domain} • {tenant.region}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span className={tenant.tier === "Enterprise Scale" ? "pill pillIndigo" : "pill pillNeutral"}>{tenant.tier}</span>
                </td>
                <td>
                  <div className={styles.volCell}>
                    <div className={styles.volTop}>
                      <strong className="num">{rowVolume(tenant).toFixed(1)}M reqs</strong>
                      <span
                        className={rowCapacity(tenant) >= 85 ? styles.volHot : undefined}
                        title={`${rowCapacity(tenant).toFixed(1)}% of monthly ingress commitment`}
                      >
                        {capacityLabel(rowCapacity(tenant))}
                      </span>
                    </div>
                    <div className="barTrack">
                      <div
                        className={`barFill ${rowCapacity(tenant) >= 85 ? "barFillBad" : rowCapacity(tenant) >= 70 ? "barFillWarn" : ""}`}
                        style={{ width: capacityWidth(rowCapacity(tenant)) }}
                      />
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`${styles.health} ${tenant.health >= 97 ? styles.healthGood : tenant.health >= 94 ? styles.healthWarn : styles.healthBad}`}>
                    <span className={styles.healthDot} aria-hidden="true" />
                    {tenant.health.toFixed(1)}%
                  </span>
                </td>
                <td className="right">
                  <strong className="num" style={{ color: "var(--text-strong)" }}>{formatMoney(rowSpend(tenant))}</strong>
                  <span className={styles.perMo}>/mo</span>
                </td>
                <td className="center">
                  <span className={`pill ${tenant.status === "Expanding" ? "pillIndigo" : tenant.status === "Healthy" ? "pillGood" : "pillBad"}`}>
                    {tenant.status}
                  </span>
                </td>
                <td className="right">
                  <div className={styles.menuWrap} data-row-menu>
                    <button
                      type="button"
                      className="btnIcon"
                      aria-label={`Actions for ${tenant.name}`}
                      aria-expanded={menuFor === tenant.id}
                      aria-haspopup="menu"
                      onClick={() => setMenuFor(menuFor === tenant.id ? null : tenant.id)}
                    >
                      <Icon name="more" size={15} />
                    </button>
                    {menuFor === tenant.id && (
                      <div className={styles.rowMenu} role="menu" aria-label={`Actions for ${tenant.name}`}>
                        <button type="button" role="menuitem" onClick={() => router.push(`/customers#${tenant.id}`)}>
                          Open account
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => copy(tenant.domain, tenant.id)}
                        >
                          {copied === tenant.id ? "Copied domain" : "Copy subdomain"}
                        </button>
                        <button type="button" role="menuitem" onClick={() => router.push(`/billing#${invoiceFor(tenant) ?? ""}`)}>
                          View invoices
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className={styles.emptyRow}>
                  No accounts match this filter. Clear the search to see all tenants.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.tableFoot}>
        <span>
          Showing <strong>{visible.length}</strong> of <strong>{rows.length}</strong> sampled · <strong>{total.toLocaleString("en-US")}</strong> total tenants
        </span>
        <div className={styles.pager} role="group" aria-label="Account pagination">
          <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label="Previous page">
            <Icon name="chevronLeft" size={13} />
          </button>
          {Array.from({ length: pageCount }, (_, i) => (
            <button
              key={i}
              type="button"
              className={styles.pageBtn}
              aria-current={i === safePage ? "page" : undefined}
              onClick={() => setPage(i)}
            >
              {i + 1}
            </button>
          ))}
          <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1} aria-label="Next page">
            <Icon name="chevronRight" size={13} />
          </button>
        </div>
      </div>
    </section>
  );
}






