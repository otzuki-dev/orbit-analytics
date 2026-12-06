"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type AccountStatus, type Tenant, type Tier } from "@/lib/data";
import {
  getEnvironment,
  getRangeCaption,
  getRangeFactor,
  getWorkspaceTenants,
} from "@/lib/workspace";
import { asset } from "@/lib/asset";
import { formatMoney } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { CopyButton, Drawer } from "@/components/ui";
import { useWorkspace, WorkspaceControls } from "@/components/Workspace";
import styles from "./Customers.module.css";

type SortKey = "name" | "tier" | "region" | "volume" | "health" | "spend";
type View = "list" | "grid";
const PAGE_SIZE = 8;

const HEALTH_BANDS = [
  { value: "all", label: "All health" },
  { value: "healthy", label: "Healthy · ≥97%" },
  { value: "watch", label: "Watch · 94–97%" },
  { value: "critical", label: "Critical · <94%" },
];

const STATUSES: (AccountStatus | "all")[] = ["all", "Expanding", "Healthy", "Rate-limited"];
const TIERS: (Tier | "all")[] = ["all", "Enterprise Scale", "Scale Pro", "Growth", "Starter"];

function healthTone(health: number) {
  if (health >= 97) return styles.good;
  if (health >= 94) return styles.warn;
  return styles.bad;
}

export function CustomersView() {
  const { range, environment, customRange } = useWorkspace();
  const environmentMeta = getEnvironment(environment);
  const rangeCaption = getRangeCaption(range, customRange);
  const rangeFactor = getRangeFactor(range, customRange);
  const { list: tenants, total } = useMemo(() => getWorkspaceTenants(environment, range, customRange), [environment, range, customRange]);
  const rowVolume = (tenant: Tenant) => tenant.volume * rangeFactor;
  const rowSpend = (tenant: Tenant) => tenant.spend * rangeFactor;
  const rowCapacity = (tenant: Tenant) => tenant.capacity * rangeFactor;
  const capacityLabel = (pct: number) => (pct < 1 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`);
  const capacityWidth = (pct: number) => `${Math.max(2, Math.min(100, pct))}%`;
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState<Tier | "all">("all");
  const [status, setStatus] = useState<AccountStatus | "all">("all");
  const [band, setBand] = useState("all");
  const [view, setView] = useState<View>("list");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "volume", dir: "desc" });
  const [page, setPage] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [exported, setExported] = useState(false);

  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.replace("#", "");
      if (id && tenants.some((t) => t.id === id)) setActiveId(id);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [tenants]);

  const active = tenants.find((t) => t.id === activeId) ?? null;

  const closeDrawer = () => {
    setActiveId(null);
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = tenants.filter((t) => {
      const matchesQuery = !q || `${t.name} ${t.domain} ${t.region} ${t.owner.name} ${t.tier}`.toLowerCase().includes(q);
      const matchesPlan = plan === "all" || t.tier === plan;
      const matchesStatus = status === "all" || t.status === status;
      const matchesBand =
        band === "all" ||
        (band === "healthy" && t.health >= 97) ||
        (band === "watch" && t.health >= 94 && t.health < 97) ||
        (band === "critical" && t.health < 94);
      return matchesQuery && matchesPlan && matchesStatus && matchesBand;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      if (sort.key === "name" || sort.key === "tier" || sort.key === "region") {
        return a[sort.key].localeCompare(b[sort.key]) * dir;
      }
      if (sort.key === "volume") return (rowVolume(a) - rowVolume(b)) * dir;
      if (sort.key === "spend") return (rowSpend(a) - rowSpend(b)) * dir;
      return (a[sort.key] - b[sort.key]) * dir;
    });
    return list;
  }, [tenants, query, plan, status, band, sort, rangeFactor]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = view === "list" ? filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE) : filtered;

  const toggleSort = (key: SortKey) =>
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "tier" || key === "region" ? "asc" : "desc" }));

  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none");

  const resetFilters = () => {
    setQuery("");
    setPlan("all");
    setStatus("all");
    setBand("all");
    setPage(0);
  };

  const exportCsv = () => {
    const rows = [
      ["account", "domain", "region", "tier", "volume_m", "period", "environment", "capacity_pct", "health_pct", "mrr_usd", "spend_window_usd", "status"],
      ...filtered.map((t) => [t.name, t.domain, t.region, t.tier, rowVolume(t).toFixed(2), range, environment, rowCapacity(t).toFixed(1), t.health, t.spend, rowSpend(t), t.status]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `orbit-accounts-${environment}-${range.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 2200);
  };

  const filtersActive = query || plan !== "all" || status !== "all" || band !== "all";

  return (
    <div className={styles.page}>
      <PageHeader
        title="Customers & Accounts"
        badge={`${total.toLocaleString("en-US")} total tenants`}
        badgeTone="indigo"
        description={`Enterprise accounts, committed telemetry volume, owner contacts and service health in the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <WorkspaceControls />
        <div className={styles.viewToggle} role="group" aria-label="Account view">
          <button type="button" className={styles.viewBtn} aria-pressed={view === "list"} onClick={() => setView("list")} title="List view">
            <Icon name="activity" size={14} />
            <span>List</span>
          </button>
          <button type="button" className={styles.viewBtn} aria-pressed={view === "grid"} onClick={() => setView("grid")} title="Grid view">
            <Icon name="grid" size={14} />
            <span>Grid</span>
          </button>
        </div>
        <button type="button" className="btn" onClick={exportCsv}>
          <Icon name="download" size={14} />
          <span aria-live="polite">{exported ? "Exported" : "Export CSV"}</span>
        </button>
      </PageHeader>

      <section className={`card ${styles.toolbar}`} aria-label="Account filters">
        <div className={styles.search}>
          <div className="searchWrap">
            <Icon name="search" size={13} />
            <input
              className="input"
              type="search"
              placeholder="Search tenants, domains, owners…"
              aria-label="Search accounts"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <label className={styles.field}>
            <span className="eyebrow">Plan</span>
            <select className="select" value={plan} onChange={(e) => { setPlan(e.target.value as Tier | "all"); setPage(0); }}>
              {TIERS.map((tier) => <option key={tier} value={tier}>{tier === "all" ? "All plans" : tier}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span className="eyebrow">Health</span>
            <select className="select" value={band} onChange={(e) => { setBand(e.target.value); setPage(0); }}>
              {HEALTH_BANDS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span className="eyebrow">Status</span>
            <select className="select" value={status} onChange={(e) => { setStatus(e.target.value as AccountStatus | "all"); setPage(0); }}>
              {STATUSES.map((s) => <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>)}
            </select>
          </label>
        </div>
        <div className={styles.toolbarFoot}>
          <span>
            <strong className="num">{filtered.length}</strong> of {tenants.length} sampled accounts match
          </span>
          {filtersActive ? (
            <button type="button" className="btn btnGhost" onClick={resetFilters}>Clear filters</button>
          ) : (
            <span className={styles.sortedNote}>Sorted by {sort.key} · {sort.dir === "asc" ? "ascending" : "descending"}</span>
          )}
        </div>
      </section>

      {view === "list" ? (
        <section className={`card ${styles.tableCard}`} aria-labelledby="accounts-table-title">
          <div className={styles.tableHead}>
            <div>
              <h2 id="accounts-table-title" className="cardTitle">Account Register</h2>
              <p className="cardSub">Select an account to open contacts, usage and health breakdown.</p>
            </div>
            <span className="chip mono">{filtered.length} rows</span>
          </div>
          <div className="tableScroll">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col" aria-sort={ariaSort("name")}>
                    <button type="button" onClick={() => toggleSort("name")}>Account <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col" aria-sort={ariaSort("tier")}>
                    <button type="button" onClick={() => toggleSort("tier")}>Plan <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col" aria-sort={ariaSort("region")}>
                    <button type="button" onClick={() => toggleSort("region")}>Region <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col" aria-sort={ariaSort("volume")}>
                    <button type="button" onClick={() => toggleSort("volume")}>Telemetry ({range}) <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col" aria-sort={ariaSort("health")}>
                    <button type="button" onClick={() => toggleSort("health")}>Health ({range}) <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col" className="right" aria-sort={ariaSort("spend")}>
                    <button type="button" onClick={() => toggleSort("spend")}>Spend ({range}) <Icon name="sort" size={10} /></button>
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="right"><span className="srOnly">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((tenant) => (
                  <tr key={tenant.id}>
                    <td>
                      <div className={styles.accountCell}>
                        <span className="mark" aria-hidden="true">{tenant.mark}</span>
                        <div>
                          <button type="button" className={styles.accountName} onClick={() => setActiveId(tenant.id)}>
                            {tenant.name}
                          </button>
                          <span className={styles.accountMeta}>{tenant.domain} · {tenant.owner.name}</span>
                        </div>
                      </div>
                    </td>
                    <td><span className={tenant.tier === "Enterprise Scale" ? "pill pillIndigo" : "pill pillNeutral"}>{tenant.tier}</span></td>
                    <td><span className={styles.region}><Icon name="globe" size={11} /> {tenant.region}</span></td>
                    <td>
                      <div className={styles.volCell}>
                        <span className="num">{rowVolume(tenant).toFixed(1)}M</span>
                        <div className="barTrack">
                          <div className={`barFill ${rowCapacity(tenant) >= 85 ? "barFillBad" : rowCapacity(tenant) >= 70 ? "barFillWarn" : ""}`} style={{ width: capacityWidth(rowCapacity(tenant)) }} />
                        </div>
                        <span className={styles.capacity} title={`${rowCapacity(tenant).toFixed(1)}% of monthly ingress commitment`}>{capacityLabel(rowCapacity(tenant))}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`${styles.health} ${healthTone(tenant.health)}`}>
                        <span className={styles.healthDot} aria-hidden="true" />
                        {tenant.health.toFixed(1)}%
                      </span>
                    </td>
                    <td className="right"><strong className="num" style={{ color: "var(--text-strong)" }}>{formatMoney(rowSpend(tenant))}</strong></td>
                    <td><span className={`pill ${tenant.status === "Expanding" ? "pillIndigo" : tenant.status === "Healthy" ? "pillGood" : "pillBad"}`}>{tenant.status}</span></td>
                    <td className="right">
                      <button type="button" className="btn" onClick={() => setActiveId(tenant.id)} aria-label={`View details for ${tenant.name}`}>
                        Details <Icon name="chevronRight" size={11} />
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr><td colSpan={8} className={styles.empty}>No accounts match these filters. Clear them to see the full register.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={styles.tableFoot}>
            <span>
              Showing <strong>{visible.length}</strong> of <strong>{filtered.length}</strong> sampled · <strong>{total.toLocaleString("en-US")}</strong> total
            </span>
            <div className={styles.pager} role="group" aria-label="Account pages">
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
      ) : (
        <section className={styles.grid} aria-label="Account cards">
          {visible.map((tenant) => (
            <button key={tenant.id} type="button" className={styles.accountCard} onClick={() => setActiveId(tenant.id)} aria-label={`Open ${tenant.name} details`}>
              <div className={styles.cardTop}>
                <span className="mark" aria-hidden="true">{tenant.mark}</span>
                <span className={`pill ${tenant.status === "Expanding" ? "pillIndigo" : tenant.status === "Healthy" ? "pillGood" : "pillBad"}`}>{tenant.status}</span>
              </div>
              <div className={styles.cardTitleRow}>
                <strong>{tenant.name}</strong>
                <span>{tenant.domain}</span>
              </div>
              <div className={styles.cardMeta}>
                <span><Icon name="globe" size={11} /> {tenant.region}</span>
                <span className={styles.tierPill}>{tenant.tier}</span>
              </div>
              <div className={styles.cardMeter}>
                <div className={styles.cardMeterTop}>
                  <span>Telemetry</span>
                  <span className="num">{rowVolume(tenant).toFixed(1)}M · {capacityLabel(rowCapacity(tenant))}</span>
                </div>
                <div className="barTrack">
                  <div className={`barFill ${rowCapacity(tenant) >= 85 ? "barFillBad" : rowCapacity(tenant) >= 70 ? "barFillWarn" : ""}`} style={{ width: capacityWidth(rowCapacity(tenant)) }} />
                </div>
              </div>
              <div className={styles.cardFoot}>
                <span className={`${styles.health} ${healthTone(tenant.health)}`}>
                  <span className={styles.healthDot} aria-hidden="true" />{tenant.health.toFixed(1)}%
                </span>
                <strong className="num">{formatMoney(tenant.spend)}<small>/mo</small></strong>
              </div>
            </button>
          ))}
          {visible.length === 0 && <p className={styles.emptyGrid}>No accounts match these filters.</p>}
        </section>
      )}

      <Drawer
        open={active !== null}
        onClose={closeDrawer}
        title={active?.name ?? "Account"}
        subtitle={active ? `${active.domain} · ${active.region} · ${active.tier}` : undefined}
        footer={
          <>
            {active && <CopyButton value={active.id} label="Copy account ID" className={styles.footerCopy} />}
            <Link href="/billing" className="btn">Invoices <Icon name="arrowRight" size={12} /></Link>
            <Link href="/security" className="btn btnPrimary">Account audit <Icon name="shield" size={13} /></Link>
          </>
        }
      >
        {active && <CustomerDetail tenant={active} range={range} volume={rowVolume(active)} />}
      </Drawer>
    </div>
  );
}

function CustomerDetail({ tenant, range, volume }: { tenant: Tenant; range: string; volume: number }) {
  return (
    <>
      <div className={styles.detailHero}>
        <div className={styles.ownerRow}>
          <img src={tenant.owner.avatar} alt={`Portrait of ${tenant.owner.name}`} className="avatar" width={46} height={46} />
          <div>
            <strong>{tenant.owner.name}</strong>
            <span>{tenant.owner.role} · owner</span>
            <a href={`mailto:${tenant.owner.email}`} className={styles.mailLink}><Icon name="mail" size={11} /> {tenant.owner.email}</a>
          </div>
        </div>
        <div className={styles.detailBadges}>
          <span className={`pill ${tenant.status === "Expanding" ? "pillIndigo" : tenant.status === "Healthy" ? "pillGood" : "pillBad"}`}>{tenant.status}</span>
          <span className={tenant.tier === "Enterprise Scale" ? "pill pillIndigo" : "pill pillNeutral"}>{tenant.tier}</span>
          <span className={`${styles.health} ${healthTone(tenant.health)}`}>
            <span className={styles.healthDot} aria-hidden="true" />{tenant.health.toFixed(1)}% health
          </span>
        </div>
      </div>

      <div className={styles.detailStats}>
        <div><span className="eyebrow">MRR · monthly</span><strong className="num">{formatMoney(tenant.spend)}</strong></div>
        <div><span className="eyebrow">Telemetry {range}</span><strong className="num">{volume.toFixed(1)}M</strong></div>
        <div><span className="eyebrow">Customer since</span><strong>{tenant.since}</strong></div>
      </div>

      <section className={styles.detailSection}>
        <h3>Current usage vs. commitment</h3>
        <UsageRow label="Ingest" used={tenant.usage.ingest} limit={tenant.usage.ingestLimit} unit="M reqs" />
        <UsageRow label="Compute" used={tenant.usage.compute} limit={tenant.usage.computeLimit} unit="CU" />
        <UsageRow label="Hot storage" used={tenant.usage.storage} limit={tenant.usage.storageLimit} unit="TB" decimals={1} />
        <UsageRow label="Seats" used={tenant.usage.seats} limit={tenant.usage.seatLimit} unit="" />
      </section>

      <section className={styles.detailSection}>
        <h3>Health breakdown</h3>
        <div className={styles.scoreGrid}>
          {Object.entries(tenant.scores).map(([key, value]) => (
            <div key={key} className={styles.score}>
              <span>{key === "errors" ? "Error budget" : key.charAt(0).toUpperCase() + key.slice(1)}</span>
              <strong className="num">{value}</strong>
              <div className="barTrack">
                <div className={`barFill ${value >= 95 ? "barFillMint" : value >= 85 ? "barFillWarn" : "barFillBad"}`} style={{ width: `${value}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.detailSection}>
        <h3>Contacts</h3>
        <div className={styles.contactList}>
          <div className={styles.contact}>
            <img src={tenant.owner.avatar} alt="" className="avatar" width={28} height={28} />
            <div>
              <strong>{tenant.owner.name}</strong>
              <span>{tenant.owner.role} · {tenant.owner.email}</span>
            </div>
            <CopyButton value={tenant.owner.email} label="Copy owner email" compact />
          </div>
          <div className={styles.contact}>
            <img src={asset("/images/executive_overview_orbit-1.jpg")} alt="" className="avatar" width={28} height={28} />
            <div>
              <strong>Accounts payable</strong>
              <span>Billing · billing@{tenant.domain}</span>
            </div>
            <CopyButton value={`billing@${tenant.domain}`} label="Copy billing email" compact />
          </div>
        </div>
      </section>

      <section className={styles.detailSection}>
        <h3>Account identifiers</h3>
        <div className={styles.idRow}>
          <span className="mono">{tenant.id}</span>
          <CopyButton value={tenant.id} label="Copy account ID" compact />
        </div>
        <p className={styles.detailNote}>Ingest endpoint: <span className="mono">https://ingest.orbit.dev/{tenant.domain.split(".")[0]}</span></p>
      </section>
    </>
  );
}

function UsageRow({ label, used, limit, unit, decimals = 0 }: { label: string; used: number; limit: number; unit: string; decimals?: number }) {
  const pct = Math.round((used / limit) * 100);
  return (
    <div className={styles.usageRow}>
      <div className={styles.usageTop}>
        <span>{label}</span>
        <span className="num">{used.toFixed(decimals)} / {limit.toFixed(decimals)} {unit} · {pct}%</span>
      </div>
      <div className="barTrack">
        <div className={`barFill ${pct >= 90 ? "barFillBad" : pct >= 75 ? "barFillWarn" : "barFillMint"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}





