"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  getEnvironment,
  getRangeCaption,
  getRangeLoad,
  getWorkspacePipelines,
} from "@/lib/workspace";
import { type Pipeline } from "@/lib/data";
import { formatCompact } from "@/lib/format";
import { Sparkline } from "@/components/Chart";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { CopyButton, Drawer, Segmented } from "@/components/ui";
import { useWorkspace, WorkspaceControls } from "@/components/Workspace";
import styles from "./Pipelines.module.css";

type Filter = "all" | "healthy" | "degraded" | "paused";

export function PipelinesView() {
  const { range, environment, customRange } = useWorkspace();
  const environmentMeta = getEnvironment(environment);
  const rangeCaption = getRangeCaption(range, customRange);
  const load = getRangeLoad(range);
  const pipelines = useMemo(() => getWorkspacePipelines(environment), [environment]);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [runOverrides, setRunOverrides] = useState<Record<string, Record<string, boolean>>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const active = pipelines.find((p) => p.id === activeId) ?? null;
  const isRunning = (pipeline: Pipeline) => runOverrides[environment]?.[pipeline.id] ?? pipeline.status !== "paused";
  const statusOf = (pipeline: Pipeline) => (!isRunning(pipeline) ? "paused" : pipeline.status === "degraded" ? "degraded" : "healthy");

  const announce = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2600);
  };

  const toggleRun = (pipeline: Pipeline) => {
    const next = !isRunning(pipeline);
    setRunOverrides((current) => ({ ...current, [environment]: { ...(current[environment] ?? {}), [pipeline.id]: next } }));
    announce(`${pipeline.name} ${next ? "resumed" : "paused"} by operator.`);
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pipelines.filter((p) => {
      const status = statusOf(p);
      const matchesFilter = filter === "all" || status === filter;
      const matchesQuery = !q || `${p.name} ${p.region} ${p.owner}`.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query, pipelines, runOverrides, environment]);

  const totals = useMemo(() => {
    const running = pipelines.filter((p) => isRunning(p));
    const throughput = running.reduce((sum, p) => sum + p.throughput, 0);
    const p95 = running.length ? Math.round(running.reduce((sum, p) => sum + p.p95, 0) / running.length) : 0;
    const errorRate = running.length ? running.reduce((sum, p) => sum + p.errorRate, 0) / running.length : 0;
    return { throughput, p95, errorRate, paused: pipelines.length - running.length };
  }, [pipelines, runOverrides, environment]);
  const errorMultiplier = range === "1H" ? 1.45 : range === "24H" ? 1.2 : range === "7D" ? 1.06 : range === "Quarter" ? 0.94 : range === "Custom" ? 1.02 : 1;
  const windowP95 = Math.round(totals.p95 * (0.9 + load * 0.1));
  const windowError = totals.errorRate * errorMultiplier * (0.9 + load * 0.1);

  const filterOptions: { value: Filter; label: string }[] = [
    { value: "all", label: `All (${pipelines.length})` },
    { value: "healthy", label: "Healthy" },
    { value: "degraded", label: "Degraded" },
    { value: "paused", label: "Paused" },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Telemetry & Ingestion Pipelines"
        badge={`${environmentMeta.short} · ${pipelines.filter((p) => p.status === "degraded").length} degraded`}
        badgeTone="warn"
        description={`Stage-level throughput, latency and error budgets for every ingestion path in the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <WorkspaceControls />
        <Link href="/analytics" className="btn"><Icon name="activity" size={14} /> Event stream</Link>
      </PageHeader>

      <p className="srOnly" role="status" aria-live="polite">{message ?? ""}</p>

      <section className={styles.statStrip} aria-label="Pipeline summary">
        <div className={styles.stat}>
          <span className="eyebrow">Average throughput</span>
          <strong className="num">{formatCompact(totals.throughput * load)} <small>req/s</small></strong>
          <span className={styles.statNote}><span className="liveDot" /> {pipelines.length - totals.paused} pipelines running</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Window p95 latency</span>
          <strong className="num">{windowP95} <small>ms</small></strong>
          <span className={styles.statNote}>SLO 80ms · {windowP95 <= 80 ? "within budget" : "over budget"}</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Window error rate</span>
          <strong className="num">{windowError.toFixed(3)}<small>%</small></strong>
          <span className={styles.statNote}>{(100 - windowError).toFixed(3)}% delivery success</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Paused by operator</span>
          <strong className="num">{totals.paused}</strong>
          <span className={styles.statNote}>{totals.paused ? "Held by operator" : "All schedulers active"}</span>
        </div>
      </section>

      <section className={styles.toolbar} aria-label="Pipeline filters">
        <Segmented ariaLabel="Filter pipelines by status" value={filter} onChange={setFilter} options={filterOptions} />
        <div className={styles.toolsRight}>
          <span className={styles.windowLabel}>{rangeCaption}</span>
          <div className="searchWrap">
            <Icon name="search" size={13} />
            <input
              className="input"
              type="search"
              placeholder="Search pipelines or regions…"
              aria-label="Search pipelines"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className={styles.grid} aria-label="Ingestion pipelines">
        {list.map((pipeline) => {
          const status = statusOf(pipeline);
          const running = isRunning(pipeline);
          const trend = pipeline.trend.map((v) => Math.round(v * load));
          const throughput = running ? Math.round(pipeline.throughput * load) : 0;
          const cardP95 = Math.round(pipeline.p95 * (0.9 + load * 0.1));
          const cardError = pipeline.errorRate * errorMultiplier * (0.9 + load * 0.1);
          return (
            <article key={pipeline.id} className={`${styles.card} ${status === "degraded" ? styles.cardDegraded : ""} ${status === "paused" ? styles.cardPaused : ""}`}>
              <div className={styles.cardHead}>
                <div className={styles.cardTitleBlock}>
                  <span className={styles.cardIcon}><Icon name="flow" size={15} /></span>
                  <div>
                    <h2>{pipeline.name}</h2>
                    <span className={styles.cardMeta}>{pipeline.owner} · <Icon name="globe" size={9} /> {pipeline.region}</span>
                  </div>
                </div>
                <span className={`pill ${status === "healthy" ? "pillGood" : status === "degraded" ? "pillWarn" : "pillNeutral"}`}>
                  <span className="dot" />{status === "healthy" ? "Healthy" : status === "degraded" ? "Degraded" : "Paused"}
                </span>
              </div>

              <div className={styles.metrics}>
                <div>
                  <span className="eyebrow">Throughput</span>
                  <strong className="num">{formatCompact(throughput)}<small> req/s</small></strong>
                </div>
                <div>
                  <span className="eyebrow">p95 latency</span>
                  <strong className="num">{cardP95}<small> ms</small></strong>
                </div>
                <div>
                  <span className="eyebrow">Error rate</span>
                  <strong className={`num ${cardError > 0.2 ? styles.hot : ""}`}>{cardError.toFixed(3)}<small>%</small></strong>
                </div>
              </div>

              <div className={styles.sparkWrap}>
                <Sparkline
                  data={trend}
                  color={status === "degraded" ? "var(--amber)" : status === "paused" ? "var(--muted)" : "var(--primary-soft)"}
                  height={44}
                  ariaLabel={`${pipeline.name} throughput trend, ${rangeCaption}`}
                />
              </div>

              <div className={styles.cardFoot}>
                <span className={styles.stageNote}>{pipeline.stages.length} stages · last event {pipeline.lastEvent}</span>
                <div className={styles.cardActions}>
                  <button type="button" className="btn" onClick={() => setActiveId(pipeline.id)} aria-haspopup="dialog">
                    Stages
                  </button>
                  <button
                    type="button"
                    className={`btn ${running ? "" : "btnPrimary"} ${styles.runBtn}`}
                    onClick={() => toggleRun(pipeline)}
                    aria-pressed={!running}
                    aria-label={`${running ? "Pause" : "Run"} ${pipeline.name}`}
                  >
                    <Icon name={running ? "pause" : "play"} size={12} />
                    {running ? "Pause" : "Run"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {list.length === 0 && (
          <p className={styles.emptyGrid}>No pipelines match this filter. Clear the search to see the fleet.</p>
        )}
      </section>

      <Drawer
        open={active !== null}
        onClose={() => setActiveId(null)}
        title={active?.name ?? "Pipeline"}
        subtitle={active ? `${active.region} · ${active.owner}` : undefined}
        footer={
          <>
            {active && <CopyButton value={active.id} label="Copy pipeline ID" />}
            <button type="button" className="btn" onClick={() => setActiveId(null)}>Close</button>
            {active && (
              <button type="button" className={`btn ${isRunning(active) ? "btnDanger" : "btnPrimary"}`} onClick={() => toggleRun(active)} aria-pressed={!isRunning(active)}>
                <Icon name={isRunning(active) ? "pause" : "play"} size={12} />
                {isRunning(active) ? "Pause pipeline" : "Resume pipeline"}
              </button>
            )}
          </>
        }
      >
        {active && <PipelineDetail pipeline={active} running={isRunning(active)} scaledTrend={active.trend.map((v) => Math.round(v * load))} load={load} errorMultiplier={errorMultiplier} />}
      </Drawer>
    </div>
  );
}

function PipelineDetail({ pipeline, running, scaledTrend, load, errorMultiplier }: { pipeline: Pipeline; running: boolean; scaledTrend: number[]; load: number; errorMultiplier: number }) {
  const totalLatency = pipeline.stages.reduce((sum, stage) => sum + stage.latency, 0);
  const windowThroughput = Math.round(pipeline.throughput * load);
  const windowP95 = Math.round(pipeline.p95 * (0.9 + load * 0.1));
  const windowError = pipeline.errorRate * errorMultiplier * (0.9 + load * 0.1);
  return (
    <>
      <div className={styles.detailMetrics}>
        <div><span className="eyebrow">Throughput</span><strong className="num">{running ? `${formatCompact(windowThroughput)} req/s` : "Paused"}</strong></div>
        <div><span className="eyebrow">p95 latency</span><strong className="num">{windowP95} ms</strong></div>
        <div><span className="eyebrow">Error rate</span><strong className={`num ${windowError > 0.2 ? styles.hot : ""}`}>{windowError.toFixed(3)}%</strong></div>
      </div>

      <div className={styles.detailSpark}>
        <Sparkline data={scaledTrend} color={running ? "var(--primary-soft)" : "var(--muted)"} height={56} ariaLabel={`${pipeline.name} throughput trend`} />
      </div>

      <section className={styles.detailSection}>
        <h3>Stages <span>current profile · total {totalLatency}ms</span></h3>
        <ol className={styles.stageList}>
          {pipeline.stages.map((stage, index) => (
            <li key={stage.name} className={styles.stage}>
              <span className={styles.stageIndex}>{String(index + 1).padStart(2, "0")}</span>
              <div className={styles.stageMain}>
                <div className={styles.stageTop}>
                  <strong>{stage.name}</strong>
                  <span className={`mono ${stage.status === "warn" ? styles.hot : ""}`}>{running ? `${stage.latency} ms` : "0 ms"}</span>
                </div>
                <div className="barTrack">
                  <div
                    className={`barFill ${stage.status === "warn" ? "barFillWarn" : "barFillMint"}`}
                    style={{ width: `${running ? Math.max(6, (stage.latency / Math.max(1, totalLatency)) * 100) : 0}%` }}
                  />
                </div>
              </div>
              <span className={`pill ${stage.status === "warn" ? "pillWarn" : "pillGood"}`}>
                <span className="dot" />{stage.status === "warn" ? "Warn" : "OK"}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.detailSection}>
        <h3>Delivery metadata</h3>
        <dl className={styles.metaList}>
          <div><dt>Pipeline ID</dt><dd className="mono">{pipeline.id}</dd></div>
          <div><dt>Region</dt><dd>{pipeline.region}</dd></div>
          <div><dt>Owner team</dt><dd>{pipeline.owner}</dd></div>
          <div><dt>Last event</dt><dd>{pipeline.lastEvent}</dd></div>
          <div><dt>Retention</dt><dd>14 days hot · 90 days cold</dd></div>
          <div><dt>Checkpoint</dt><dd className="mono">offset 184,209,442</dd></div>
        </dl>
      </section>

      <p className={styles.detailNote}>
        Pausing a pipeline stops new Kafka consumers while keeping offsets committed. Events buffered at the edge
        gateway replay automatically on resume.
      </p>
    </>
  );
}






