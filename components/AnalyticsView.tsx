"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  eventFunnel,
  type AnalyticsEvent,
  type EventKind,
  type RangeKey,
} from "@/lib/data";
import {
  getEnvironment,
  getRangeCaption,
  getRangeFactor,
  getWorkspaceEvents,
  getWorkspaceSeries,
} from "@/lib/workspace";
import { formatCompact, formatNumber, formatSigned } from "@/lib/format";
import { AreaChart } from "@/components/Chart";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { CopyButton, Segmented, JsonView } from "@/components/ui";
import { useWorkspace, WorkspaceControls } from "@/components/Workspace";
import styles from "./Analytics.module.css";

const KIND_LABEL: Record<EventKind, string> = {
  api: "API",
  auth: "Auth",
  billing: "Billing",
  ingest: "Ingest",
  security: "Security",
};

const KIND_TONE: Record<EventKind, string> = {
  api: "pillIndigo",
  auth: "pillNeutral",
  billing: "pillGood",
  ingest: "pillIndigo",
  security: "pillWarn",
};

const KIND_OPTIONS: { value: "all" | EventKind; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "api", label: "API" },
  { value: "auth", label: "Auth" },
  { value: "ingest", label: "Ingest" },
  { value: "billing", label: "Billing" },
  { value: "security", label: "Security" },
];

type SortKey = "count" | "delta" | "p95" | "name";
const PAGE_SIZE = 6;

export function AnalyticsView() {
  const { range, environment, customRange } = useWorkspace();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | EventKind>("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "count", dir: "desc" });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [exported, setExported] = useState(false);

  const environmentMeta = getEnvironment(environment);
  const rangeFactor = getRangeFactor(range, customRange);
  const factor = rangeFactor * environmentMeta.factor;
  const p95Offset = range === "1H" ? 3 : range === "24H" ? 2 : range === "7D" ? 1 : range === "Quarter" ? -1 : range === "Custom" ? 0.5 : 0;
  const windowP95 = Math.round(environmentMeta.p95 + p95Offset);
  const deltaShift = (rangeFactor - 1) * 2.5;
  const cvr = ({ "1H": 1.8, "24H": 2.0, "7D": 2.2, "30D": 2.3, Quarter: 2.6, Custom: 2.2 })[range];
  const uniqueDelta = (6.4 + (rangeFactor - 1) * 0.8).toFixed(1);
  const rejectedPct = (0.38 + (1 - rangeFactor) * 0.03).toFixed(2);
  const funnelSteps = eventFunnel.map((step, index) => (index === eventFunnel.length - 1 ? { ...step, pct: cvr } : step));
  const rangeCaption = getRangeCaption(range, customRange);
  const allEvents = useMemo(() => getWorkspaceEvents(environment), [environment]);
  const points = useMemo(() => getWorkspaceSeries(range, environment, customRange), [range, environment, customRange]);

  const chart = useMemo(() => {
    const accepted = points.map((p) => Math.round(p.volume * 0.0064 * 10) / 10);
    const processed = points.map((p, i) => Math.round(p.volume * 0.0064 * (0.955 + 0.012 * Math.sin(i))) * 10 / 10);
    return { accepted, processed, peak: Math.max(...accepted) };
  }, [points]);

  const scaled = useMemo(
    () => allEvents.map((e) => ({
      ...e,
      scaledCount: Math.max(1, Math.round(e.count * rangeFactor)),
      delta: Math.round((e.delta + deltaShift) * 10) / 10,
      p95: Math.round(e.p95 + p95Offset),
    })),
    [allEvents, rangeFactor, p95Offset, deltaShift],
  );

  const totalEvents = scaled.reduce((sum, e) => sum + e.scaledCount, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = scaled.filter((e) => (kind === "all" ? true : e.kind === kind) && (!q || `${e.name} ${e.kind}`.toLowerCase().includes(q)));
    const dir = sort.dir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      if (sort.key === "name") return a.name.localeCompare(b.name) * dir;
      if (sort.key === "count") return (a.scaledCount - b.scaledCount) * dir;
      if (sort.key === "delta") return (a.delta - b.delta) * dir;
      return (a.p95 - b.p95) * dir;
    });
    return list;
  }, [query, kind, sort, scaled]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const topTypes = useMemo(
    () => [...scaled].sort((a, b) => b.scaledCount - a.scaledCount).slice(0, 4),
    [scaled],
  );

  const toggleSort = (key: SortKey) =>
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));

  const exportCsv = () => {
    const rows = [
      ["event", "kind", "count", "delta_pct", "p95_ms", "range"],
      ...scaled.map((e) => [e.name, e.kind, e.scaledCount, e.delta, e.p95, range]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `orbit-events-${environment}-${range.toLowerCase()}.csv`;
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
        title="Analytics & Events Stream"
        badge={`${environmentMeta.short} stream`}
        description={`Every ingested event, its payload, cost and processing latency for the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <WorkspaceControls />
        <button type="button" className="btn" onClick={exportCsv}>
          <Icon name="download" size={14} />
          <span aria-live="polite">{exported ? "Exported" : "Export Events"}</span>
        </button>
        <Link href="/pipelines" className="btn">
          <Icon name="flow" size={14} /> Pipelines
        </Link>
      </PageHeader>

      <section className={styles.statStrip} aria-label="Event stream summary">
        <div className={styles.stat}>
          <span className="eyebrow">Events in window</span>
          <strong className="num">{formatCompact(totalEvents, 2)}</strong>
          <span className={styles.statNote}>{rangeCaption}</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Unique actors</span>
          <strong className="num">{formatCompact(184200 * factor + 4800, 1)}</strong>
          <span className={styles.statNote}><span className="pill pillGood">+{uniqueDelta}%</span> vs prior window</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Rejected events</span>
          <strong className="num">{formatCompact(totalEvents * (Number(rejectedPct) / 100), 1)}</strong>
          <span className={styles.statNote}>{rejectedPct}% schema rejects</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">p95 processing</span>
          <strong className="num">{windowP95} <small>ms</small></strong>
          <span className={styles.statNote}><span className="pill pillGood">SLO {environmentMeta.p95 + 8}ms</span></span>
        </div>
      </section>

      <div className={styles.grid}>
        <section className="card" aria-labelledby="volume-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="volume-title" className="cardTitle">Event Volume by Window</h2>
              <p className="cardSub">Accepted events measured against the processing pipeline output</p>
            </div>
            <span className="chip chipIndigo mono">M events</span>
          </div>
          <div className={styles.chartBody}>
            <div className={styles.chartLegend}>
              <span><span className={styles.dot} style={{ background: "var(--chart-1)" }} /> Ingested events</span>
              <span><span className={styles.dot} style={{ background: "var(--chart-2)" }} /> Processed &amp; stored</span>
              <span className={styles.chartMeta}>Peak {formatCompact(chart.peak, 1)}M · {rangeCaption}</span>
            </div>
            <AreaChart
              labels={points.map((p) => p.label)}
              series={[
                { key: "accepted", label: "Ingested events", color: "var(--chart-1)", data: chart.accepted },
                { key: "processed", label: "Processed & stored", color: "var(--chart-2)", data: chart.processed },
              ]}
              baseline={{ value: Math.round(chart.peak * 0.62), label: "Pipeline capacity" }}
              format={(n) => `${formatCompact(n, 1)}M`}
              height={230}
              ariaLabel={`Event volume, ${rangeCaption}`}
              tooltipCaption={() => rangeCaption}
            />
            <div className={styles.typeGrid}>
              {topTypes.map((event) => (
                <div key={event.id} className={styles.typeRow}>
                  <span className={styles.typeName}>{event.name}</span>
                  <div className="barTrack">
                    <div className="barFill" style={{ width: `${(event.scaledCount / topTypes[0].scaledCount) * 100}%` }} />
                  </div>
                  <span className={`num ${styles.typeCount}`}>{formatCompact(event.scaledCount, 1)}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="card" aria-labelledby="funnel-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="funnel-title" className="cardTitle">Activation Funnel</h2>
              <p className="cardSub">Docs visit to paid conversion · {rangeCaption}</p>
            </div>
            <span className="pill pillGood"><span className="dot" />{cvr.toFixed(1)}% CVR</span>
          </div>
          <div className={styles.funnel}>
            {funnelSteps.map((step, index) => {
              const count = Math.max(1, Math.round(step.count * factor));
              const previous = index === 0 ? step.count : funnelSteps[index - 1].count;
              const drop = index === 0 ? 0 : 100 - (step.count / previous) * 100;
              return (
                <div key={step.label} className={styles.funnelStep}>
                  <div className={styles.funnelTop}>
                    <span>{index + 1}. {step.label}</span>
                    <span className="num">{formatNumber(count)}</span>
                  </div>
                  <div className={styles.funnelTrack}>
                    <div
                      className={styles.funnelBar}
                      style={{ width: `${Math.max(step.pct, 4)}%`, opacity: 1 - index * 0.11 }}
                    />
                  </div>
                  <div className={styles.funnelMeta}>
                    <span className="num">{step.pct}% of visitors</span>
                    {index > 0 && <span className={styles.drop}>−{drop.toFixed(1)}% step drop</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className={styles.funnelFoot}>
            Widest drop: <strong>Signup started → Workspace created</strong> (−35.7%)
          </div>
        </section>
      </div>

      <section className={`card ${styles.tableCard}`} aria-labelledby="events-title">
        <div className={styles.tableHead}>
          <div>
            <h2 id="events-title" className="cardTitle">Top Events</h2>
            <p className="cardSub">Expand any row to inspect the raw payload schema and delivery metadata.</p>
          </div>
          <div className={styles.tableTools}>
            <div className="searchWrap">
              <Icon name="search" size={13} />
              <input
                className="input"
                type="search"
                placeholder="Search event names…"
                aria-label="Search events"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <Segmented
              ariaLabel="Filter by event type"
              value={kind}
              options={KIND_OPTIONS}
              onChange={(value) => {
                setKind(value);
                setPage(0);
              }}
            />
          </div>
        </div>

        <div className="tableScroll">
          <table className="data">
            <thead>
              <tr>
                <th scope="col" aria-sort={sort.key === "name" ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => toggleSort("name")}>Event <Icon name="sort" size={10} /></button>
                </th>
                <th scope="col">Type</th>
                <th scope="col" className="right" aria-sort={sort.key === "count" ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => toggleSort("count")}>Volume <Icon name="sort" size={10} /></button>
                </th>
                <th scope="col" className="right">Share</th>
                <th scope="col" className="right" aria-sort={sort.key === "delta" ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => toggleSort("delta")}>vs Prior <Icon name="sort" size={10} /></button>
                </th>
                <th scope="col" className="right" aria-sort={sort.key === "p95" ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" onClick={() => toggleSort("p95")}>p95 <Icon name="sort" size={10} /></button>
                </th>
                <th scope="col" className="right">Payload</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((event) => {
                const isOpen = expanded === event.id;
                return (
                  <EventRow
                    key={event.id}
                    event={event}
                    open={isOpen}
                    onToggle={() => setExpanded(isOpen ? null : event.id)}
                    total={totalEvents}
                    range={range}
                  />
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.emptyRow}>
                    No events match this filter. Try a different type or clear the search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.tableFoot}>
          <span>
            Showing <strong>{visible.length}</strong> of <strong>{filtered.length}</strong> event types · <strong>{formatCompact(totalEvents, 1)}</strong> events in window
          </span>
          <div className={styles.pager}>
            <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.max(0, safePage - 1))} disabled={safePage === 0} aria-label="Previous page">
              <Icon name="chevronLeft" size={13} />
            </button>
            {Array.from({ length: pageCount }, (_, i) => (
              <button key={i} type="button" className={styles.pageBtn} aria-current={i === safePage ? "page" : undefined} onClick={() => setPage(i)}>
                {i + 1}
              </button>
            ))}
            <button type="button" className={styles.pageArrow} onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))} disabled={safePage >= pageCount - 1} aria-label="Next page">
              <Icon name="chevronRight" size={13} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function EventRow({
  event,
  open,
  onToggle,
  total,
  range,
}: {
  event: AnalyticsEvent & { scaledCount: number };
  open: boolean;
  onToggle: () => void;
  total: number;
  range: RangeKey;
}) {
  return (
    <>
      <tr className={open ? styles.rowOpen : undefined}>
        <td>
          <div className={styles.eventCell}>
            <button
              type="button"
              className={styles.expandBtn}
              aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} payload for ${event.name}`}
              onClick={onToggle}
            >
              <Icon name="chevronRight" size={12} />
            </button>
            <span className={`mono ${styles.eventName}`}>{event.name}</span>
          </div>
        </td>
        <td><span className={`pill ${KIND_TONE[event.kind]}`}>{KIND_LABEL[event.kind]}</span></td>
        <td className="right"><strong className="num" style={{ color: "var(--text-strong)" }}>{formatCompact(event.scaledCount, 2)}</strong></td>
        <td className="right">
          <div className={styles.share}>
            <div className="barTrack">
              <div className="barFill" style={{ width: `${(event.scaledCount / total) * 100 * 3}%` }} />
            </div>
            <span className="num">{((event.scaledCount / total) * 100).toFixed(1)}%</span>
          </div>
        </td>
        <td className="right">
          <span className={event.delta >= 0 ? "pill pillGood" : "pill pillBad"}>{formatSigned(event.delta)}</span>
        </td>
        <td className="right"><span className={`num ${styles.latency}`}>{event.p95}ms</span></td>
        <td className="right">
          <button type="button" className="btn" onClick={onToggle} aria-expanded={open}>
            {open ? "Hide" : "View"} <Icon name="chevronDown" size={11} />
          </button>
        </td>
      </tr>
      {open && (
        <tr className={styles.payloadRow}>
          <td colSpan={7}>
            <div className={styles.payload}>
              <div className={styles.payloadHead}>
                <div>
                  <span className="eyebrow">Sample payload · {range}</span>
                  <p className={styles.payloadNote}>Schema-validated JSON as received at the edge gateway.</p>
                </div>
                <div className={styles.payloadActions}>
                  <CopyButton value={JSON.stringify(event.payload, null, 2)} label={`Copy ${event.name} payload`} />
                  <Link href="/pipelines" className="btn">Trace in pipeline <Icon name="arrowRight" size={12} /></Link>
                </div>
              </div>
              <JsonView data={event.payload} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}




