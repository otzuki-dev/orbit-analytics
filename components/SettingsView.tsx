"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { CURRENT_USER, WORKSPACES } from "@/lib/data";
import { Icon } from "./Icons";
import { PageHeader } from "./PageHeader";
import { useWorkspace } from "./Workspace";
import styles from "./Settings.module.css";

type Theme = "executive" | "telemetry";

const THEMES: { id: Theme; name: string; blurb: string; swatches: string[] }[] = [
  {
    id: "executive",
    name: "Executive Precision",
    blurb: "Indigo accent, deep navy surfaces. The default boardroom palette.",
    swatches: ["var(--swatch-exec-1)", "var(--swatch-exec-2)", "var(--swatch-exec-3)"],
  },
  {
    id: "telemetry",
    name: "Telemetry Cyan",
    blurb: "Cyan instrument accent with cooler, higher-contrast panels.",
    swatches: ["var(--swatch-tel-1)", "var(--swatch-tel-2)", "var(--swatch-tel-3)"],
  },
];

const NOTIFICATIONS = [
  { id: "live", label: "Live ingestion feed", hint: "Streaming throughput in the top bar", initial: true },
  { id: "anomaly", label: "Anomaly alerts", hint: "Rate limits, latency and error spikes", initial: true },
  { id: "digest", label: "Weekly digest", hint: "Monday summary of revenue and telemetry", initial: false },
  { id: "invoice", label: "Invoice receipts", hint: "Email a copy when a payment settles", initial: true },
];

function readStored(key: string, fallback: string) {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — keep in memory */
  }
}

export function SettingsView() {
  const { environment } = useWorkspace();
  const workspace = WORKSPACES[environment === "production" ? 0 : environment === "staging" ? 1 : 2];
  const [theme, setTheme] = useState<Theme>("executive");
  const [name, setName] = useState(CURRENT_USER.name);
  const [email, setEmail] = useState(CURRENT_USER.email);
  const [timezone, setTimezone] = useState("UTC");
  const [refresh, setRefresh] = useState("30");
  const [saved, setSaved] = useState(false);
  const [switches, setSwitches] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIFICATIONS.map((n) => [n.id, n.initial])),
  );

  useEffect(() => {
    const stored = readStored("orbit.theme", "executive");
    if (stored === "telemetry" || stored === "executive") {
      setTheme(stored);
      document.documentElement.dataset.theme = stored;
    }
    setSwitches((current) => {
      const next = { ...current };
      for (const n of NOTIFICATIONS) next[n.id] = readStored(`orbit.notify.${n.id}`, String(n.initial)) === "true";
      return next;
    });
    setTimezone(readStored("orbit.timezone", "UTC"));
    setRefresh(readStored("orbit.refresh", "30"));
    setName(readStored("orbit.profile.name", CURRENT_USER.name));
    setEmail(readStored("orbit.profile.email", CURRENT_USER.email));
  }, []);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    store("orbit.theme", next);
  };

  const toggle = (id: string) => {
    setSwitches((current) => {
      const next = { ...current, [id]: !current[id] };
      store(`orbit.notify.${id}`, String(next[id]));
      return next;
    });
  };

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    store("orbit.profile.name", name);
    store("orbit.profile.email", email);
    store("orbit.timezone", timezone);
    store("orbit.refresh", refresh);
    window.dispatchEvent(new CustomEvent("orbit-profile", { detail: { name, email } }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Settings"
        description="Profile, appearance and workspace preferences for this ORBIT deployment."
        badge="Saved locally"
        badgeTone="indigo"
      />

      <div className={styles.grid}>
        <section className="card" aria-labelledby="appearance-title">
          <div className="cardHead">
            <div>
              <h2 id="appearance-title" className="cardTitle">Appearance</h2>
              <p className="cardSub">Theme applies instantly across every screen</p>
            </div>
            <Icon name="sun" size={16} />
          </div>
          <div className={styles.body}>
            <div className={styles.themeGrid} role="radiogroup" aria-label="Colour theme">
              {THEMES.map((option) => {
                const active = option.id === theme;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`${styles.themeCard} ${active ? styles.themeActive : ""}`}
                    onClick={() => applyTheme(option.id)}
                  >
                    <span className={styles.swatches} aria-hidden="true">
                      {option.swatches.map((color) => (
                        <span key={color} style={{ background: color }} />
                      ))}
                    </span>
                    <span className={styles.themeText}>
                      <strong>{option.name}</strong>
                      <small>{option.blurb}</small>
                    </span>
                    <span className={styles.themeCheck} aria-hidden="true">
                      {active && <Icon name="check" size={12} />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className={styles.note}>
              <Icon name="info" size={13} /> Preference is stored in this browser only.
            </p>
          </div>
        </section>

        <section className="card" aria-labelledby="profile-title">
          <div className="cardHead">
            <div>
              <h2 id="profile-title" className="cardTitle">Profile</h2>
              <p className="cardSub">Account details shown across the workspace</p>
            </div>
          </div>
          <form className={styles.body} onSubmit={saveProfile}>
            <div className={styles.profileRow}>
              <img src={CURRENT_USER.avatar} alt="" className="avatar" width={44} height={44} />
              <div>
                <strong className={styles.profileName}>{name}</strong>
                <p className={styles.profileRole}>{CURRENT_USER.role}</p>
              </div>
              <span className={`pill ${styles.profilePlan}`}>PRO</span>
            </div>
            <label className={styles.field}>
              <span>Display name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <label className={styles.field}>
              <span>Email</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            <div className={styles.twoCols}>
              <label className={styles.field}>
                <span>Timezone</span>
                <select className="select" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/Berlin">Europe/Berlin</option>
                  <option value="Asia/Singapore">Asia/Singapore</option>
                </select>
              </label>
              <label className={styles.field}>
                <span>Refresh interval</span>
                <select className="select" value={refresh} onChange={(e) => setRefresh(e.target.value)}>
                  <option value="10">Every 10s</option>
                  <option value="30">Every 30s</option>
                  <option value="60">Every minute</option>
                </select>
              </label>
            </div>
            <div className={styles.formFoot}>
              <button type="submit" className="btn btnPrimary">Save changes</button>
              <span className={styles.saved} role="status" aria-live="polite">
                {saved ? "Saved" : ""}
              </span>
            </div>
          </form>
        </section>

        <section className="card" aria-labelledby="notify-title">
          <div className="cardHead">
            <div>
              <h2 id="notify-title" className="cardTitle">Notifications</h2>
              <p className="cardSub">Choose what reaches your inbox and alert tray</p>
            </div>
          </div>
          <ul className={styles.body}>
            {NOTIFICATIONS.map((item) => (
              <li key={item.id} className={styles.notifyRow}>
                <span>
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={switches[item.id]}
                  aria-label={item.label}
                  className={styles.switch}
                  onClick={() => toggle(item.id)}
                >
                  <span />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-labelledby="workspace-title">
          <div className="cardHead">
            <div>
              <h2 id="workspace-title" className="cardTitle">Workspace</h2>
              <p className="cardSub">Deployment and plan for the active tenant</p>
            </div>
          </div>
          <div className={styles.body}>
            <dl className={styles.meta}>
              <div>
                <dt>Workspace</dt>
                <dd>{workspace.name}</dd>
              </div>
              <div>
                <dt>Plan</dt>
                <dd>{workspace.plan}</dd>
              </div>
              <div>
                <dt>Primary region</dt>
                <dd>{workspace.region}</dd>
              </div>
              <div>
                <dt>Build</dt>
                <dd className="mono">v3.4-PROD</dd>
              </div>
            </dl>
            <div className={styles.linkRow}>
              <Link href="/billing" className="btn">Manage plan</Link>
              <Link href="/security" className="btn">Access &amp; audit log</Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
