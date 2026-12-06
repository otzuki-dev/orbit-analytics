"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CURRENT_USER, NAV, WORKSPACES, searchIndex, type SearchEntry } from "@/lib/data";
import { getBaseThroughput, getEnvironment, getWorkspaceAnomalies, getWorkspaceEvents, getWorkspaceInvoices, getWorkspaceTicker, getWorkspaceTenants, type EnvironmentKey } from "@/lib/workspace";
import { EnvironmentSelect, useWorkspace } from "./Workspace";
import { Icon, OrbitMark, type IconName } from "./Icons";
import { formatCompact } from "@/lib/format";
import styles from "./Shell.module.css";

const PAGE_TITLES: Record<string, string> = {
  "/": "Executive Overview",
  "/analytics": "Analytics & Events",
  "/customers": "Customers & Accounts",
  "/pipelines": "Ingestion Pipelines",
  "/security": "Security & Access",
  "/billing": "Billing & Invoices",
  "/settings": "Settings",
};

const GROUP_ORDER: SearchEntry["group"][] = ["Navigate", "Tenants", "Events", "Invoices"];

/* ------------------------------------------------------------------ */
/* Live widgets                                                        */
/* ------------------------------------------------------------------ */

function UtcClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const time = now ? now.toISOString().slice(11, 19) : "--:--:--";  return (
    <span className={styles.clock} title="Coordinated Universal Time">
      <Icon name="globe" size={13} />
      <span className="mono">{time}</span>
      <span className={styles.clockZone}>UTC</span>
    </span>
  );
}

function LiveIngestion({ paused, base }: { paused: boolean; base: number }) {
  const [value, setValue] = useState(base);
  useEffect(() => {
    setValue(base);
    if (paused) return;
    const timer = setInterval(() => {
      setValue((v) => {
        const drift = Math.round(Math.sin(Date.now() / 4200) * base * 0.011);
        return Math.max(Math.round(base * 0.89), Math.min(Math.round(base * 1.11), v + drift));
      });
    }, 2000);
    return () => clearInterval(timer);
  }, [paused, base]);

  return (
    <span className={styles.liveValue}>
      <span className="mono">{formatCompact(value, 2)}</span> req/s
    </span>
  );
}

const WORKSPACE_ENV: Record<string, EnvironmentKey> = {
  "ws-prod": "production",
  "ws-staging": "staging",
  "ws-sandbox": "sandbox",
};

/* ------------------------------------------------------------------ */
/* Command palette                                                     */
/* ------------------------------------------------------------------ */

function CommandPalette({
  open,
  query,
  setQuery,
  onClose,
  returnFocus,
  onReturnFocus,
}: {
  open: boolean;
  query: string;
  setQuery: (q: string) => void;
  onClose: () => void;
  returnFocus: RefObject<HTMLInputElement | null>;
  onReturnFocus: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { environment } = useWorkspace();
  const [active, setActive] = useState(0);

  const scopedIndex = useMemo(() => {
    const tenantIds = new Set(getWorkspaceTenants(environment).list.map((tenant) => tenant.id));
    const eventIds = new Set(getWorkspaceEvents(environment).map((event) => event.id));
    const invoiceIds = new Set(getWorkspaceInvoices(environment).map((invoice) => invoice.id));
    return searchIndex.filter(
      (entry) =>
        entry.group === "Navigate" ||
        (entry.group === "Tenants" && tenantIds.has(entry.id)) ||
        (entry.group === "Events" && eventIds.has(entry.id)) ||
        (entry.group === "Invoices" && invoiceIds.has(entry.id)),
    );
  }, [environment]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q
      ? scopedIndex.filter((e) => `${e.label} ${e.meta} ${e.keywords}`.toLowerCase().includes(q))
      : scopedIndex.filter((e) => e.group !== "Events" && e.group !== "Invoices");
    return GROUP_ORDER.map((group) => ({ group, items: pool.filter((e) => e.group === group).slice(0, group === "Navigate" ? 6 : 5) })).filter(
      (g) => g.items.length > 0,
    );
  }, [query, scopedIndex]);

  const flat = useMemo(() => results.flatMap((g) => g.items), [results]);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = previous;
      clearTimeout(focusTimer);
      onReturnFocus();
      returnFocus.current?.focus();
    };
  }, [open, returnFocus, onReturnFocus]);

  useEffect(() => setActive(0), [query]);

  const go = useCallback(
    (entry?: SearchEntry) => {
      if (!entry) return;
      onClose();
      setQuery("");
      router.push(entry.href);
    },
    [onClose, router, setQuery],
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (flat.length ? (i + 1) % flat.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(flat[active]);
    }
  };

  if (!open) return null;

  let counter = -1;
  return (
    <div className={styles.paletteOverlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.palette} role="dialog" aria-modal="true" aria-label="Global search" onKeyDown={onKeyDown}>
        <div className={styles.paletteSearch}>
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tenants, events, invoices, pages…"
            aria-label="Search tenants, events, invoices and pages"
            aria-controls="palette-results"
            aria-activedescendant={flat[active] ? `palette-${flat[active].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            autoComplete="off"
          />
          <kbd>ESC</kbd>
        </div>
        <div className={styles.paletteResults} id="palette-results" role="listbox" aria-label="Search results">
          {flat.length === 0 && (
            <p className={styles.paletteEmpty}>
              No matches for <strong>&ldquo;{query}&rdquo;</strong>. Try a tenant, event name or invoice ID.
            </p>
          )}
          {results.map((group) => (
            <div key={group.group} className={styles.paletteGroup}>
              <p className={styles.paletteGroupLabel}>{group.group}</p>
              {group.items.map((entry) => {
                counter += 1;
                const index = counter;
                return (
                  <button
                    key={entry.id}
                    id={`palette-${entry.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    className={styles.paletteItem}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(entry)}
                  >
                    <span className={styles.paletteIcon}>
                      <Icon
                        name={
                          entry.group === "Tenants" ? "users" : entry.group === "Events" ? "activity" : entry.group === "Invoices" ? "card" : "arrowRight"
                        }
                        size={14}
                      />
                    </span>
                    <span className={styles.paletteText}>
                      <span>{entry.label}</span>
                      <small>{entry.meta}</small>
                    </span>
                    <span className={styles.paletteEnter}>
                      <Icon name="arrowRight" size={12} />
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className={styles.paletteFoot}>
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                              */
/* ------------------------------------------------------------------ */

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { environment, setEnvironment, range, customRange } = useWorkspace();
  const environmentMeta = getEnvironment(environment);
  const openAlerts = getWorkspaceAnomalies(environment, range, customRange).filter((item) => item.severity === "HIGH" || item.severity === "CRITICAL").length;
  const tickerItems = getWorkspaceTicker(environment);
  const liveBase = getBaseThroughput(environment);
  const skipPaletteFocus = useRef(false);
  const handlePaletteReturnFocus = useCallback(() => {
    skipPaletteFocus.current = true;
  }, []);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState({ name: CURRENT_USER.name, email: CURRENT_USER.email });
  const workspace = WORKSPACES.find((ws) => WORKSPACE_ENV[ws.id] === environment) ?? WORKSPACES[0];
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [livePaused, setLivePaused] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("orbit.sidebar.collapsed") === "true");
    } catch {
      /* storage unavailable — keep expanded */
    }
  }, []);

  useEffect(() => {
    const readProfile = () => {
      try {
        setProfile({
          name: window.localStorage.getItem("orbit.profile.name") || CURRENT_USER.name,
          email: window.localStorage.getItem("orbit.profile.email") || CURRENT_USER.email,
        });
      } catch {
        /* keep defaults */
      }
    };
    readProfile();
    const onProfile = (event: Event) => {
      const detail = (event as CustomEvent<{ name: string; email: string }>).detail;
      if (detail?.name && detail?.email) setProfile(detail);
    };
    window.addEventListener("orbit-profile", onProfile);
    return () => window.removeEventListener("orbit-profile", onProfile);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setAlertsOpen(false);
    setWorkspaceOpen(false);
    setUserOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!workspaceOpen && !alertsOpen && !userOpen) return;
    const onDown = (event: MouseEvent) => {
      if (workspaceOpen && !workspaceRef.current?.contains(event.target as Node)) setWorkspaceOpen(false);
      if (alertsOpen && !alertRef.current?.contains(event.target as Node)) setAlertsOpen(false);
      if (userOpen && !userRef.current?.contains(event.target as Node)) setUserOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setWorkspaceOpen(false);
        setAlertsOpen(false);
        setUserOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [workspaceOpen, alertsOpen, userOpen]);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem("orbit.sidebar.collapsed", String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    setQuery("");
  }, []);
  const pageTitle = PAGE_TITLES[pathname] ?? "Not found";

  return (
    <div className={`${styles.shell} ${collapsed ? styles.isCollapsed : ""}`}>
      <a href="#main" className="skipLink">Skip to content</a>

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`} aria-label="Primary">
        <div className={styles.brandRow}>
          <Link href="/" className={styles.brand} aria-label="ORBIT home">
            <span className={styles.brandMark}><OrbitMark size={26} /></span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>ORBIT</span>
              <span className={styles.brandMeta}>v3.4-PROD</span>
            </span>
          </Link>
          <button type="button" className={styles.collapseBtn} onClick={toggleCollapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name={collapsed ? "chevronRight" : "collapse"} size={16} />
          </button>
          <button type="button" className={styles.mobileClose} onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className={styles.workspaceWrap} ref={workspaceRef}>
          <button
            type="button"
            className={styles.workspaceBtn}
            onClick={() => setWorkspaceOpen((v) => !v)}
            aria-expanded={workspaceOpen}
            aria-haspopup="menu"
            title={workspace.name}
          >
            <span className={styles.wsMark}>{workspace.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
            <span className={styles.wsText}>
              <span className={styles.wsName}>{workspace.name}</span>
              <span className={styles.wsPlan}>{workspace.plan}</span>
            </span>
            <Icon name="chevronsUpDown" size={13} />
          </button>
          {workspaceOpen && (
            <div className={styles.menu} role="menu" aria-label="Switch workspace">
              <p className={styles.menuLabel}>Workspaces</p>
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={ws.id === workspace.id}
                  className={styles.menuItem}
                  onClick={() => {
                    setEnvironment(WORKSPACE_ENV[ws.id] ?? "production");
                    setWorkspaceOpen(false);
                  }}
                >
                  <span className={styles.menuItemMain}>
                    <span>{ws.name}</span>
                    <small>{ws.plan} · {ws.region}</small>
                  </span>
                  {ws.id === workspace.id && <Icon name="check" size={14} />}
                </button>
              ))}
              <div className={styles.menuDivider} />
              <Link href="/billing" className={styles.menuLink} role="menuitem">
                <Icon name="card" size={13} /> Manage plans
              </Link>
            </div>
          )}
        </div>

        <nav className={styles.nav} aria-label="Sections">
          {NAV.map((section) => (
            <div key={section.title} className={styles.navSection}>
              <p className={styles.navTitle}>{section.title}</p>
              <ul>
                {section.items.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`${styles.navLink} ${active ? styles.navActive : ""}`}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                      >
                        <span className={styles.navIcon}><Icon name={item.icon as IconName} size={16} /></span>
                        <span className={styles.navLabel}>{item.label}</span>
                        {item.badge && <span className={styles.navBadge}>{item.badge}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={styles.sidebarFoot}>
          <Link href="/pipelines" className={styles.statusCard} title="All Systems Operational">
            <span className={styles.statusTop}>
              <span className="liveDot" />
              <span className={styles.statusText}>All Systems Operational</span>
            </span>
            <span className={styles.statusMeta}>
              <span className="mono">{environmentMeta.uptime}%</span> uptime · {environmentMeta.pops} POPs
            </span>
          </Link>
          <div className={styles.sidebarUser}>
            <img src={CURRENT_USER.avatar} alt="" className="avatar" width={30} height={30} />
            <span className={styles.userText}>
              <span>{profile.name}</span>
              <small>{CURRENT_USER.role}</small>
            </span>
            <span className={styles.userPlan}>PRO</span>
          </div>
        </div>
      </aside>

      {mobileOpen && <div className={styles.scrim} onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button type="button" className={styles.mobileMenu} onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}>
              <Icon name="menu" size={18} />
            </button>
            <button type="button" className={styles.mobileSearch} onClick={() => setPaletteOpen(true)} aria-label="Search tenants, events and invoices">
              <Icon name="search" size={16} />
            </button>
            <nav className={styles.crumbs} aria-label="Breadcrumb">
              <Link href="/" className={styles.crumbRoot}>{workspace.name}</Link>
              <Icon name="chevronRight" size={12} />
              <span aria-current="page">{pageTitle}</span>
            </nav>
            <EnvironmentSelect />
          </div>

          <div className={styles.topbarRight}>
            <div className={styles.searchField}>
              <Icon name="search" size={14} />
              <input
                ref={searchRef}
                type="search"
                placeholder="Search tenants, events, invoices…"
                aria-label="Search tenants, events and invoices"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPaletteOpen(true);
                }}
                onFocus={() => {
                  if (skipPaletteFocus.current) {
                    skipPaletteFocus.current = false;
                    return;
                  }
                  setPaletteOpen(true);
                }}
                onClick={() => setPaletteOpen(true)}
              />
              <kbd className={styles.kbd}>⌘K</kbd>
            </div>

            <button
              type="button"
              className={`${styles.liveChip} ${livePaused ? styles.livePaused : ""}`}
              onClick={() => setLivePaused((v) => !v)}
              aria-pressed={!livePaused}
              title={livePaused ? "Resume live ingestion feed" : "Pause live ingestion feed"}
            >
              <span className={livePaused ? styles.pausedDot : "liveDot"} />
              <span className={styles.liveLabel}>Live Ingestion</span>
              <LiveIngestion paused={livePaused} base={liveBase} />
            </button>

            <UtcClock />

            <div className={styles.alertWrap} ref={alertRef}>
              <button
                type="button"
                className={styles.iconBtn}
                aria-label={`Notifications: ${openAlerts} open alerts`}
                aria-expanded={alertsOpen}
                onClick={() => setAlertsOpen((v) => !v)}
              >
                <Icon name="bell" size={16} />
                {openAlerts > 0 && <span className={styles.alertDot} />}
              </button>
              {alertsOpen && (
                <div className={styles.alertMenu} role="dialog" aria-label="Notifications">
                  <p className={styles.menuLabel}>Open alerts</p>
                  <Link href="/security" className={styles.alertItem} onClick={() => setAlertsOpen(false)}>
                    <span className="pill pillBad">HIGH</span>
                    <span>
                      Rate limit threshold breached
                      <small>auth-proxy-eu-2 · 2m ago</small>
                    </span>
                  </Link>
                  <Link href="/pipelines" className={styles.alertItem} onClick={() => setAlertsOpen(false)}>
                    <span className="pill pillWarn">WARN</span>
                    <span>
                      EU auth proxy latency degraded
                      <small>p95 64ms · 6m ago</small>
                    </span>
                  </Link>
                  <Link href="/security" className={styles.menuLink}>
                    Open audit log <Icon name="arrowRight" size={12} />
                  </Link>
                </div>
              )}
            </div>

            <div className={styles.userWrap} ref={userRef}>
              <button
                type="button"
                className={styles.topUser}
                aria-haspopup="menu"
                aria-expanded={userOpen}
                aria-label={`Account menu for ${profile.name}`}
                onClick={() => setUserOpen((v) => !v)}
              >
                <img src={CURRENT_USER.avatar} alt="" className="avatar" width={28} height={28} />
                <span className={styles.topUserText}>
                  <span>{profile.name}</span>
                  <small>{CURRENT_USER.role}</small>
                </span>
                <Icon name="chevronDown" size={12} />
              </button>
              {userOpen && (
                <div className={styles.userMenu} role="menu" aria-label="Account">
                  <div className={styles.userMenuHead}>
                    <span>{profile.name}</span>
                    <small>{profile.email}</small>
                  </div>
                  <Link href="/settings" className={styles.menuLink} role="menuitem" onClick={() => setUserOpen(false)}>
                    <Icon name="settings" size={13} /> Settings &amp; appearance
                  </Link>
                  <Link href="/billing" className={styles.menuLink} role="menuitem" onClick={() => setUserOpen(false)}>
                    <Icon name="card" size={13} /> Billing &amp; plan
                  </Link>
                  <button
                    type="button"
                    className={styles.menuLink}
                    role="menuitem"
                    onClick={() => {
                      setUserOpen(false);
                      setPaletteOpen(true);
                    }}
                  >
                    <Icon name="search" size={13} /> Command palette
                    <kbd className={styles.menuKbd}>⌘K</kbd>
                  </button>
                  <div className={styles.menuDivider} />
                  <p className={styles.userMenuFoot}>{workspace.name} · {workspace.plan}</p>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className={styles.ticker} role="region" aria-label="Live infrastructure ticker">
          <span className={styles.tickerTag}>Live</span>
          <div className={styles.tickerTrack}>
            <div className={styles.tickerRow}>
              {tickerItems.map((item) => (
                <span key={item} className={styles.tickerItem}>
                  <span className={styles.tickerDot} aria-hidden="true" />
                  {item}
                </span>
              ))}
            </div>
            <div className={styles.tickerRow} aria-hidden="true">
              {tickerItems.map((item) => (
                <span key={item} className={styles.tickerItem}>
                  <span className={styles.tickerDot} />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>

        <main id="main" className={styles.content}>
          {children}
          <footer className={styles.footer}>
            <span>ORBIT Analytics · {workspace.name}</span>
            <span className="mono">us-east-1 · eu-central-1 · ap-south-1</span>
            <span>Demo data · refreshed 8s ago</span>
          </footer>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        query={query}
        setQuery={setQuery}
        onClose={closePalette}
        returnFocus={searchRef}
        onReturnFocus={handlePaletteReturnFocus}
      />
    </div>
  );
}


