"use client";

import { useEffect, useMemo, useState } from "react";
import {
  accessPolicies,
  type ApiKey,
  type Severity,
} from "@/lib/data";
import {
  getEnvironment,
  getWorkspaceApiKeys,
  getWorkspaceAuditLog,
  getWorkspaceSessions,
} from "@/lib/workspace";
import { PageHeader } from "@/components/PageHeader";
import { Icon } from "@/components/Icons";
import { Modal, Segmented, useCopy } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import styles from "./Security.module.css";

type SeverityFilter = "all" | Severity;

const SEVERITY_TONE: Record<Severity, string> = {
  CRITICAL: "pillBad",
  HIGH: "pillBad",
  WARN: "pillWarn",
  INFO: "pillIndigo",
};

export function SecurityView() {
  const { environment } = useWorkspace();
  const environmentMeta = getEnvironment(environment);
  const workspaceAudit = useMemo(() => getWorkspaceAuditLog(environment), [environment]);
  const workspaceKeys = useMemo(() => getWorkspaceApiKeys(environment), [environment]);
  const [revokedSessions, setRevokedSessions] = useState<Record<string, Record<string, boolean>>>({});
  const sessions = useMemo(
    () => getWorkspaceSessions(environment).filter((session) => !revokedSessions[environment]?.[session.id]),
    [environment, revokedSessions],
  );
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [rotating, setRotating] = useState<ApiKey | null>(null);
  const [rotated, setRotated] = useState<Record<string, boolean>>({});
  const [policies, setPolicies] = useState(accessPolicies);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [auditQuery, setAuditQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setRevealed({});
    setRotated({});
  }, [environment]);
  const { copied, copy } = useCopy();

  const announce = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2800);
  };

  const activeKeys = workspaceKeys.filter((key) => key.status === "active");
  const revokedKeys = workspaceKeys.filter((key) => key.status === "revoked").length;
  const auditRows = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return workspaceAudit.filter((entry) => {
      const matchesSeverity = severity === "all" || entry.severity === severity;
      const matchesQuery = !q || `${entry.title} ${entry.detail} ${entry.actor} ${entry.service}`.toLowerCase().includes(q);
      return matchesSeverity && matchesQuery;
    });
  }, [workspaceAudit, severity, auditQuery]);

  const revokeSession = (id: string) => {
    const target = sessions.find((s) => s.id === id);
    setRevokedSessions((current) => ({ ...current, [environment]: { ...(current[environment] ?? {}), [id]: true } }));
    announce(`Session ${id} revoked${target ? ` · ${target.device}` : ""}.`);
  };

  const rotateKey = () => {
    if (!rotating) return;
    setRotated((current) => ({ ...current, [rotating.id]: true }));
    announce(`${rotating.name} key rotated. Previous secret is now invalid.`);
    setRotating(null);
  };

  const togglePolicy = (id: string) => {
    setPolicies((current) =>
      current.map((policy) => (policy.id === id ? { ...policy, enabled: !policy.enabled } : policy)),
    );
    const policy = policies.find((p) => p.id === id);
    if (policy) announce(`${policy.name} ${policy.enabled ? "disabled" : "enabled"}.`);
  };

  const exportAudit = () => {
    const rows = [
      ["severity", "title", "detail", "actor", "service", "time"],
      ...auditRows.map((e) => [e.severity, e.title, e.detail, e.actor, e.service, e.time]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "orbit-audit-log.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce("Audit log exported as CSV.");
  };

  const severityCounts = {
    critical: workspaceAudit.filter((e) => e.severity === "CRITICAL").length,
    high: workspaceAudit.filter((e) => e.severity === "HIGH").length,
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Security & Access Management"
        badge={`${severityCounts.critical + severityCounts.high} open events`}
        badgeTone="warn"
        description={`Session control, key lifecycle, policy enforcement and the immutable audit stream for the ${environmentMeta.short.toLowerCase()} workspace (${environmentMeta.region}).`}
      >
        <button type="button" className="btn" onClick={exportAudit}>
          <Icon name="download" size={14} /> Download audit log
        </button>
      </PageHeader>

      <p className="srOnly" role="status" aria-live="polite">{message ?? ""}</p>

      <section className={styles.statStrip} aria-label="Security posture">
        <div className={styles.stat}>
          <span className="eyebrow">Active sessions</span>
          <strong className="num">{sessions.length}</strong>
          <span className={styles.statNote}>{sessions.filter((s) => s.trusted).length} trusted · {sessions.filter((s) => s.current).length} current</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Live API keys</span>
          <strong className="num">{activeKeys.length}</strong>
          <span className={styles.statNote}>{revokedKeys} revoked · 90d rotation</span>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">MFA coverage</span>
          <strong className="num">100<small>%</small></strong>
          <span className={styles.statNote}>Hardware keys enforced</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statTop}><span className="eyebrow">Audit events (24h)</span><span className="liveDot" /></span>
          <strong className="num">{workspaceAudit.length}</strong>
          <span className={styles.statNote}>0 unresolved critical</span>
        </div>
      </section>

      <div className={styles.grid}>
        <section className={`card ${styles.keysCard}`} aria-labelledby="keys-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="keys-title" className="cardTitle">API Keys</h2>
              <p className="cardSub">Secrets are shown once; reveal and copy are audited.</p>
            </div>
            <span className="chip mono">{activeKeys.length} active</span>
          </div>
          <div className="tableScroll">
            <table className="data" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col">Key</th>
                  <th scope="col">Scopes</th>
                  <th scope="col">Last used</th>
                  <th scope="col" className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {workspaceKeys.map((key) => (
                  <tr key={key.id}>
                    <td>
                      <div className={styles.keyCell}>
                        <span className={styles.keyIcon}><Icon name="key" size={12} /></span>
                        <div>
                          <strong>{key.name}</strong>
                          <code className={styles.keyValue}>
                            {revealed[key.id] ? key.secret : `${key.prefix}••••••••••••`}
                          </code>
                          <span className={styles.keyMeta}>
                            Created {key.created}
                            {rotated[key.id] && <> · <span className={styles.rotated}>rotated just now</span></>}
                            {key.status === "revoked" && <> · <span className={styles.revoked}>revoked</span></>}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={styles.scopes}>
                        {key.scopes.map((scope) => <span key={scope} className="pill pillNeutral">{scope}</span>)}
                      </div>
                    </td>
                    <td><span className={styles.lastUsed}>{key.lastUsed}</span></td>
                    <td className="right">
                      <div className={styles.keyActions}>
                        <button
                          type="button"
                          className="btn"
                          aria-pressed={Boolean(revealed[key.id])}
                          onClick={() => setRevealed((current) => ({ ...current, [key.id]: !current[key.id] }))}
                        >
                          {revealed[key.id] ? "Hide" : "Reveal"}
                        </button>
                        <button
                          type="button"
                          className="btnIcon"
                          aria-label={`Copy ${key.name} secret`}
                          title="Copy secret"
                          onClick={() => copy(key.secret, key.id)}
                        >
                          <Icon name={copied === key.id ? "check" : "copy"} size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setRotating(key)}
                          disabled={key.status === "revoked"}
                          aria-haspopup="dialog"
                        >
                          Rotate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.cardFoot}>
            <span>Secrets rotate automatically every 90 days. <span className="mono">key_live_8f21</span> is used by 4 services.</span>
          </div>
        </section>

        <section className={`card ${styles.sessionsCard}`} aria-labelledby="sessions-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="sessions-title" className="cardTitle">Active Sessions</h2>
              <p className="cardSub">Device-level access for workspace members.</p>
            </div>
            <span className="pill pillGood"><span className="dot" />All verified</span>
          </div>
          <ul className={styles.sessionList}>
            {sessions.map((session) => (
              <li key={session.id} className={styles.session}>
                <span className={styles.deviceIcon} aria-hidden="true"><Icon name="lock" size={13} /></span>
                <div className={styles.sessionMain}>
                  <div className={styles.sessionTop}>
                    <strong>{session.device}</strong>
                    {session.current && <span className="pill pillIndigo">This device</span>}
                    {!session.trusted && <span className="pill pillWarn">Untrusted</span>}
                  </div>
                  <span className={styles.sessionMeta}>{session.browser} · {session.location} · <span className="mono">{session.ip}</span></span>
                  <span className={styles.sessionTime}>Last active {session.lastActive}</span>
                </div>
                {session.current ? (
                  <span className={styles.currentTag}>Current</span>
                ) : (
                  <button type="button" className="btn btnGhost" onClick={() => revokeSession(session.id)}>
                    Revoke
                  </button>
                )}
              </li>
            ))}
            {sessions.length === 0 && <li className={styles.noSessions}>No other sessions are active.</li>}
          </ul>
          <div className={styles.cardFoot}>
            <span>Sessions expire after 12h idle. Revocation applies immediately.</span>
          </div>
        </section>
      </div>

      <div className={styles.grid}>
        <section className={`card ${styles.auditCard}`} aria-labelledby="audit-title">
          <div className={styles.auditHead}>
            <div>
              <h2 id="audit-title" className="cardTitle">Audit &amp; Event Stream</h2>
              <p className="cardSub">Signed, append-only log of every privileged action.</p>
            </div>
            <div className={styles.auditTools}>
              <Segmented
                ariaLabel="Filter audit by severity"
                value={severity}
                onChange={setSeverity}
                options={[
                  { value: "all", label: `All ${workspaceAudit.length}` },
                  { value: "CRITICAL", label: "Critical" },
                  { value: "HIGH", label: "High" },
                  { value: "WARN", label: "Warn" },
                  { value: "INFO", label: "Info" },
                ]}
              />
              <div className="searchWrap">
                <Icon name="search" size={12} />
                <input
                  className="input"
                  type="search"
                  placeholder="Search audit…"
                  aria-label="Search audit log"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
          <ul className={styles.auditList}>
            {auditRows.map((entry) => (
              <li key={entry.id} className={styles.auditRow}>
                <span className={styles.auditTime}>{entry.time}</span>
                <span className={`pill ${SEVERITY_TONE[entry.severity]}`}>{entry.severity}</span>
                <div className={styles.auditMain}>
                  <strong>{entry.title}</strong>
                  <p>{entry.detail}</p>
                  <span className={styles.auditMeta}>Actor: {entry.actor} · Service: <span className="mono">{entry.service}</span></span>
                </div>
              </li>
            ))}
            {auditRows.length === 0 && <li className={styles.noAudit}>No audit entries match this filter.</li>}
          </ul>
          <div className={styles.cardFoot}>
            <span>Showing {auditRows.length} of {workspaceAudit.length} entries · retained 400 days</span>
            <span className="mono">log-sig · 9f27ac41bd07e9</span>
          </div>
        </section>

        <section className={`card ${styles.policyCard}`} aria-labelledby="policy-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="policy-title" className="cardTitle">Access Policies</h2>
              <p className="cardSub">Workspace-wide enforcement, applied at the edge.</p>
            </div>
          </div>
          <ul className={styles.policyList}>
            {policies.map((policy) => (
              <li key={policy.id} className={styles.policy}>
                <div className={styles.policyMain}>
                  <div className={styles.policyTop}>
                    <strong>{policy.name}</strong>
                    <span className="pill pillNeutral">{policy.enabled ? policy.level : "Advisory"}</span>
                  </div>
                  <p>{policy.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={policy.enabled}
                  aria-label={`${policy.name}: ${policy.enabled ? "enabled" : "disabled"}`}
                  className={styles.switch}
                  onClick={() => togglePolicy(policy.id)}
                >
                  <span className={styles.switchThumb} />
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.cardFoot}>
            <span>Policy changes propagate to 14 edge POPs in under 30s.</span>
          </div>
        </section>
      </div>

      <Modal
        open={rotating !== null}
        onClose={() => setRotating(null)}
        title="Rotate API key"
        subtitle={rotating?.name}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRotating(null)}>Cancel</button>
            <button type="button" className="btn btnDanger" onClick={rotateKey}>Rotate key now</button>
          </>
        }
      >
        <p>
          Rotating <strong className="mono">{rotating?.prefix}</strong> invalidates the current secret immediately.
          Services using this key will fail until they are updated with the new value.
        </p>
        <ul className={styles.confirmList}>
          <li>4 services currently authenticate with this key.</li>
          <li>Last used {rotating?.lastUsed} · scopes {rotating?.scopes.join(", ")}.</li>
          <li>A copy of the new secret is written to your secret manager.</li>
        </ul>
      </Modal>
    </div>
  );
}




