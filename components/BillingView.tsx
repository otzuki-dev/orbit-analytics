"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  getEnvironment,
  getRangeCaption,
  getRangeFactor,
  getWorkspaceChannels,
  getWorkspaceInvoices,
  getWorkspacePlanRevenue,
  getWorkspacePlans,
  getWorkspaceSeries,
  getWorkspaceTenants,
  getWorkspaceUsage,
} from "@/lib/workspace";
import { type Invoice } from "@/lib/data";
import { formatCompact, formatMoney } from "@/lib/format";
import { AreaChart, Donut, Sparkline } from "@/components/Chart";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { Modal, Segmented } from "@/components/ui";
import { useWorkspace, WorkspaceControls } from "@/components/Workspace";
import styles from "./Billing.module.css";

type StatusFilter = "all" | Invoice["status"];
const PAGE_SIZE = 7;

const STATUS_TONE: Record<Invoice["status"], string> = {
  Paid: "pillGood",
  Open: "pillIndigo",
  Overdue: "pillBad",
  Void: "pillNeutral",
};

export function BillingView() {
  const { range, environment, customRange } = useWorkspace();
  const environmentMeta = getEnvironment(environment);
  const rangeCaption = getRangeCaption(range, customRange);
  const invoices = useMemo(() => getWorkspaceInvoices(environment), [environment]);
  const planData = useMemo(() => getWorkspacePlans(environment), [environment]);
  const planRevenue = useMemo(() => getWorkspacePlanRevenue(environment, range, customRange), [environment, range, customRange]);
  const usage = useMemo(() => getWorkspaceUsage(environment), [environment]);
  const channels = useMemo(() => getWorkspaceChannels(environment), [environment]);
  const { list: workspaceTenants } = useMemo(() => getWorkspaceTenants(environment, range, customRange), [environment, range, customRange]);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [tierOpen, setTierOpen] = useState(false);
  const [retried, setRetried] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setRetried(false);
  }, [environment]);

  const points = useMemo(() => getWorkspaceSeries(range, environment, customRange), [range, environment, customRange]);
  const rangeFactor = getRangeFactor(range, customRange);
  const chart = useMemo(() => {
    const targetBilled = Math.max(1, Math.round(planData.mrr * rangeFactor));
    const rawBilled = points.map((p) => p.revenue * 1.06);
    const rawCollected = points.map((p, i) => p.revenue * (0.88 + 0.05 * Math.sin(i)));
    const rawBilledSum = Math.max(1, rawBilled.reduce((sum, value) => sum + value, 0));
    const rawCollectedSum = Math.max(1, rawCollected.reduce((sum, value) => sum + value, 0));
    const billed = rawBilled.map((value) => Math.max(1, Math.round((value * targetBilled) / rawBilledSum)));
    const collected = rawCollected.map((value) => Math.max(1, Math.round((value * targetBilled * 0.88) / rawCollectedSum)));
    return { billed, collected, peak: Math.max(...billed) };
  }, [points, planData.mrr, rangeFactor]);
  const windowBilled = chart.billed.reduce((sum, value) => sum + value, 0);
  const windowCollected = chart.collected.reduce((sum, value) => sum + value, 0);
  const windowNet = Math.max(0, windowBilled - windowCollected);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter(
      (invoice) =>
        (status === "all" || invoice.status === status) &&
        (!q || `${invoice.id} ${invoice.tenant} ${invoice.period}`.toLowerCase().includes(q)),
    );
  }, [status, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const announce = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2600);
  };

  const downloadInvoice = (invoice: Invoice) => {
    const body = [
      "ORBIT ANALYTICS — INVOICE",
      "================================================",
      `Invoice:   ${invoice.id}`,
      `Tenant:    ${invoice.tenant}`,
      `Period:    ${invoice.period}`,
      `Issued:    ${invoice.issued}`,
      `Due:       ${invoice.due}`,
      `Method:    ${invoice.method}`,
      "",
      "Line item                         Amount",
      "Platform subscription ............ " + formatMoney(invoice.amount),
      "Telemetry overage ................ $0",
      "Tax .............................. $0",
      "------------------------------------------------",
      "Total due ........................ " + formatMoney(invoice.amount),
      "",
      `Status: ${invoice.status}`,
      "Thank you for building on ORBIT.",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${invoice.id}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce(`${invoice.id} downloaded.`);
  };

  const exportStatement = () => {
    const rows = [
      ["invoice", "tenant", "period", "amount_usd", "status", "issued", "due"],
      ...filtered.map((i) => [i.id, i.tenant, i.period, i.amount, i.status, i.issued, i.due]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "orbit-statement.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce("Statement exported as CSV.");
  };

  const enterprise = workspaceTenants.filter((t) => t.tier === "Enterprise Scale");
  const overdueCount = invoices.filter((invoice) => invoice.status === "Overdue").length;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Billing, Usage & Invoices"
        badge={`${environmentMeta.short} · Nov close`}
        description={`Recurring revenue, committed consumption, collections and the invoice registry for the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <WorkspaceControls />
        <button type="button" className="btn btnPrimary" onClick={exportStatement}>
          <Icon name="download" size={14} /> Export statement
        </button>
      </PageHeader>

      <p className="srOnly" role="status" aria-live="polite">{message ?? ""}</p>

      <div className={styles.grid}>
        <section className={`card ${styles.summaryCard}`} aria-labelledby="mrr-title">
          <div className={styles.summaryHead}>
            <div>
              <span className="eyebrow">Monthly recurring revenue</span>
              <div className={styles.mrrRow}>
                <strong className="num">{formatMoney(planData.mrr)}</strong>
                <span className="pill pillGood"><Icon name="arrowUpRight" size={11} />{environmentMeta.mrrDelta}</span>
              </div>
              <span className={styles.arr}>ARR run rate <strong className="num">{formatMoney(planData.arr)}</strong> · <span className={styles.arrDelta}>+{formatMoney(Math.round(12400 * environmentMeta.factor))} MoM</span></span>
            </div>
            <div className={styles.summaryMeta}>
              <div><span className="eyebrow">Billed · {range}</span><strong className="num">{formatMoney(windowBilled)}</strong></div>
              <div><span className="eyebrow">Collected · {range}</span><strong className="num">{formatMoney(windowCollected)}</strong></div>
              <div><span className="eyebrow">Net · {range}</span><strong className={`num ${styles.outstanding}`}>{formatMoney(windowNet)}</strong></div>
            </div>
          </div>

          <div className={styles.chartLegend}>
            <span><span className={styles.dot} style={{ background: "var(--chart-1)" }} /> Billed revenue</span>
            <span><span className={styles.dot} style={{ background: "var(--chart-2)" }} /> Collected</span>
            <span className={styles.chartMeta}>Peak {formatMoney(chart.peak)} · {rangeCaption}</span>
          </div>

          <AreaChart
            labels={points.map((p) => p.label)}
            series={[
              { key: "billed", label: "Billed revenue", color: "var(--chart-1)", data: chart.billed },
              { key: "collected", label: "Collected", color: "var(--chart-2)", data: chart.collected },
            ]}
            format={(n) => `$${formatCompact(n, 1)}`}
            unit=""
            height={196}
            ariaLabel={`Billed revenue and collections, ${rangeCaption}`}
            tooltipCaption={() => range}
          />

          <div className={styles.summaryFoot}>
            <span>Net revenue retention · mo <strong className="num">{environmentMeta.nrr}%</strong></span>
            <span>Avg. revenue / tenant · mo <strong className="num">{formatMoney(planData.mrr / Math.max(1, environmentMeta.tenantCount), 2)}</strong></span>
            <span>Dunning recovery · mo <strong className="num">{environmentMeta.key === "production" ? "92.1" : environmentMeta.key === "staging" ? "84.6" : "71.2"}%</strong></span>
          </div>
        </section>

        <section className="card" aria-labelledby="plans-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="plans-title" className="cardTitle">Plan Revenue Distribution</h2>
              <p className="cardSub">Revenue in the selected window by subscription tier</p>
            </div>
            <button type="button" className="btn" onClick={() => setTierOpen(true)}>Tier config</button>
          </div>
          <div className={styles.planBody}>
            <Donut segments={planRevenue.distribution} centerValue={planRevenue.total >= 1000 ? `$${(planRevenue.total / 1000).toFixed(1)}k` : formatMoney(planRevenue.total)} centerLabel="Window Total" size={132} />
            <div className={styles.planRows}>
              {planRevenue.rows.map((plan) => (
                <div key={plan.name} className={styles.planRow}>
                  <div className={styles.planTop}>
                    <span><span className={styles.dot} style={{ background: plan.color }} />{plan.name}</span>
                    <strong className="num">{formatMoney(plan.amount)}</strong>
                  </div>
                  <div className="barTrack">
                    <div className="barFill" style={{ width: `${plan.pct}%`, background: plan.color }} />
                  </div>
                  <span className={styles.planMeta}>{plan.tenants.toLocaleString("en-US")} tenants · {plan.pct}% of window</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.planFoot}>
            <span>Enterprise ACV <strong className="num">{formatMoney(planData.enterpriseAcv)}/yr</strong></span>
            <Link href="/customers" className="link">View accounts <Icon name="arrowRight" size={12} /></Link>
          </div>
        </section>
      </div>

      <div className={styles.grid}>
        <section className="card" aria-labelledby="usage-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="usage-title" className="cardTitle">Committed Usage</h2>
              <p className="cardSub">Current billing period · resets Dec 01, 2026</p>
            </div>
            <span className="chip chipIndigo mono">Nov 2026</span>
          </div>
          <div className={styles.usageGrid}>
            {usage.map((meter) => {
              const pct = Math.round((meter.used / meter.limit) * 100);
              return (
                <div key={meter.id} className={styles.meter}>
                  <div className={styles.meterTop}>
                    <span>{meter.label}</span>
                    <strong className="num">{meter.used.toLocaleString("en-US")} / {meter.limit.toLocaleString("en-US")} {meter.unit}</strong>
                  </div>
                  <div className="barTrack">
                    <div
                      className={`barFill ${pct >= 85 ? "barFillBad" : pct >= 70 ? "barFillWarn" : "barFillMint"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className={styles.meterMeta}>
                    <span>{meter.note}</span>
                    <span className="num">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className={styles.cardFoot}>
            <span>Overage is billed at $0.0004 per 1k events. Estimated overage this period: <strong className="num">$0</strong>.</span>
          </div>
        </section>

        <section className="card" aria-labelledby="collections-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="collections-title" className="cardTitle">Collection Channels</h2>
              <p className="cardSub">Settled volume by payment rail · current period</p>
            </div>
            <span className="pill pillGood"><span className="dot" />On track</span>
          </div>
          <div className={styles.channels}>
            {channels.map((channel) => (
              <div key={channel.id} className={styles.channel}>
                <div className={styles.channelTop}>
                  <span><span className={styles.dot} style={{ background: channel.color }} />{channel.name}</span>
                  <strong className="num">{formatMoney(channel.amount)}</strong>
                </div>
                <div className="barTrack">
                  <div className="barFill" style={{ width: `${channel.share}%`, background: channel.color }} />
                </div>
                <div className={styles.channelMeta}>
                  <span>{channel.count} invoices settled</span>
                  <span className="num">{channel.share}%</span>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.collectionsFoot}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setRetried(true);
                announce(`Retry queued for ${overdueCount} overdue invoices.`);
              }}
              disabled={retried || overdueCount === 0}
            >
              <Icon name="refresh" size={12} /> {retried ? "Retry queued" : `Retry failed charges (${overdueCount})`}
            </button>
            <Sparkline data={chart.collected} color="var(--mint)" height={34} ariaLabel="Collections trend" />
          </div>
        </section>
      </div>

      <section className={`card ${styles.tableCard}`} aria-labelledby="invoices-title">
        <div className={styles.tableHead}>
          <div>
            <h2 id="invoices-title" className="cardTitle">Invoice Registry</h2>
            <p className="cardSub">November 2026 · issued invoices, settlement state and downloadable statements.</p>
          </div>
          <div className={styles.tableTools}>
            <div className="searchWrap">
              <Icon name="search" size={13} />
              <input
                className="input"
                type="search"
                placeholder="Search invoice or tenant…"
                aria-label="Search invoices"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <Segmented
              ariaLabel="Filter invoices by status"
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(0);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "Paid", label: "Paid" },
                { value: "Open", label: "Open" },
                { value: "Overdue", label: "Overdue" },
                { value: "Void", label: "Void" },
              ]}
            />
          </div>
        </div>
        <div className="tableScroll">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Tenant</th>
                <th scope="col">Period</th>
                <th scope="col" className="right">Amount</th>
                <th scope="col">Issued</th>
                <th scope="col">Due</th>
                <th scope="col">Status</th>
                <th scope="col" className="right">Download</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((invoice) => (
                <tr key={invoice.id} id={invoice.id}>
                  <td><span className="mono" style={{ color: "var(--text-strong)", fontSize: 11 }}>{invoice.id}</span></td>
                  <td>
                    <Link href={`/customers#${invoice.tenantId}`} className={styles.tenantLink}>{invoice.tenant}</Link>
                    <span className={styles.method}>{invoice.method}</span>
                  </td>
                  <td>{invoice.period}</td>
                  <td className="right"><strong className="num" style={{ color: "var(--text-strong)" }}>{formatMoney(invoice.amount)}</strong></td>
                  <td><span className={styles.dateCell}>{invoice.issued}</span></td>
                  <td><span className={styles.dateCell}>{invoice.due}</span></td>
                  <td><span className={`pill ${STATUS_TONE[invoice.status]}`}>{invoice.status}</span></td>
                  <td className="right">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => downloadInvoice(invoice)}
                      aria-label={`Download invoice ${invoice.id}`}
                    >
                      <Icon name="download" size={12} /> Download
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={8} className={styles.empty}>No invoices match this filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFoot}>
          <span>Showing <strong>{visible.length}</strong> of <strong>{filtered.length}</strong> invoices · Nov 2026 close in 4 days</span>
          <div className={styles.pager} role="group" aria-label="Invoice pages">
            <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label="Previous page">
              <Icon name="chevronLeft" size={13} />
            </button>
            {Array.from({ length: pageCount }, (_, i) => (
              <button key={i} type="button" className={styles.pageBtn} aria-current={i === safePage ? "page" : undefined} onClick={() => setPage(i)}>{i + 1}</button>
            ))}
            <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1} aria-label="Next page">
              <Icon name="chevronRight" size={13} />
            </button>
          </div>
        </div>
      </section>

      <section className={`card ${styles.tableCard}`} aria-labelledby="enterprise-title">
        <div className={styles.tableHead}>
          <div>
            <h2 id="enterprise-title" className="cardTitle">Enterprise Billing Registry</h2>
            <p className="cardSub">Annual commitments, consumed telemetry and renewal dates for enterprise-scale accounts.</p>
          </div>
          <span className="chip mono">{enterprise.length} contracts</span>
        </div>
        <div className="tableScroll">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col" className="right">Annual commitment</th>
                <th scope="col">Consumed</th>
                <th scope="col" className="right">Overage est.</th>
                <th scope="col">Renewal</th>
                <th scope="col">Status</th>
                <th scope="col" className="right">Action</th>
              </tr>
            </thead>
            <tbody>
              {enterprise.map((tenant, index) => {
                const consumed = Math.round((tenant.usage.ingest / tenant.usage.ingestLimit) * 100);
                const overage = consumed > 90 ? Math.round(tenant.spend * 0.08) : 0;
                const renewal = ["Jan 14, 2027", "Feb 01, 2027", "Mar 22, 2027", "Jan 30, 2027", "Apr 05, 2027", "Feb 18, 2027", "Mar 01, 2027"][index % 7];
                return (
                  <tr key={tenant.id}>
                    <td>
                      <div className={styles.registryCell}>
                        <span className="mark" aria-hidden="true">{tenant.mark}</span>
                        <div>
                          <Link href={`/customers#${tenant.id}`} className={styles.tenantLink}>{tenant.name}</Link>
                          <span className={styles.method}>{tenant.domain} · {tenant.region}</span>
                        </div>
                      </div>
                    </td>
                    <td className="right"><strong className="num" style={{ color: "var(--text-strong)" }}>{formatMoney(tenant.spend * 12)}</strong></td>
                    <td>
                      <div className={styles.consumed}>
                        <div className="barTrack">
                          <div className={`barFill ${consumed >= 90 ? "barFillBad" : consumed >= 75 ? "barFillWarn" : "barFillMint"}`} style={{ width: `${consumed}%` }} />
                        </div>
                        <span className="num">{consumed}%</span>
                      </div>
                    </td>
                    <td className="right"><span className="num">{formatMoney(overage)}</span></td>
                    <td><span className={styles.dateCell}>{renewal}</span></td>
                    <td>
                      <span className={`pill ${tenant.status === "Expanding" ? "pillIndigo" : tenant.status === "Healthy" ? "pillGood" : "pillBad"}`}>
                        {tenant.status}
                      </span>
                    </td>
                    <td className="right">
                      <Link href={`/customers#${tenant.id}`} className="btn">Manage <Icon name="chevronRight" size={11} /></Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className={styles.cardFoot}>
          <span>Commitments are billed annually in advance; usage overages settle monthly.</span>
          <span className="mono">Renewal runbook · finance/orbit-q4</span>
        </div>
      </section>

      <Modal
        open={tierOpen}
        onClose={() => setTierOpen(false)}
        title="Tier configuration"
        subtitle="Effective for the Dec 2026 billing cycle"
        width={560}
        footer={<><button type="button" className="btn" onClick={() => setTierOpen(false)}>Close</button><Link href="/customers" className="btn btnPrimary">Manage accounts</Link></>}
      >
        <div className="tableScroll">
          <table className="data" style={{ minWidth: 420 }}>
            <thead>
              <tr><th scope="col">Plan</th><th scope="col" className="right">MRR</th><th scope="col" className="right">Tenants</th><th scope="col" className="right">ACV</th></tr>
            </thead>
            <tbody>
              {planData.plans.map((plan) => (
                <tr key={plan.name}>
                  <td><span className={styles.dot} style={{ background: plan.color, display: "inline-block", marginRight: 6 }} />{plan.name}</td>
                  <td className="right num">{formatMoney(plan.amount)}</td>
                  <td className="right num">{plan.tenants}</td>
                  <td className="right num">{formatMoney(plan.acv)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.modalNote}>Plan changes are prorated to the day and applied on the next invoice run.</p>
      </Modal>
    </div>
  );
}








