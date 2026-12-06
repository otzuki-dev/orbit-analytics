"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { RANGES, type RangeKey } from "@/lib/data";
import {
  DEFAULT_CUSTOM_RANGE,
  ENV_BY_KEY,
  ENVIRONMENTS,
  getRangeCaption,
  type CustomRange,
  type EnvironmentKey,
} from "@/lib/workspace";
import { Icon } from "./Icons";
import { Modal, RangeTabs } from "./ui";
import styles from "./Workspace.module.css";

type WorkspaceValue = {
  range: RangeKey;
  setRange: (range: RangeKey) => void;
  environment: EnvironmentKey;
  setEnvironment: (environment: EnvironmentKey) => void;
  customRange: CustomRange;
  setCustomRange: (range: CustomRange) => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

const RANGE_KEY = "orbit.range";
const ENV_KEY = "orbit.environment";
const CUSTOM_KEY = "orbit.custom-range";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<RangeKey>("30D");
  const [environment, setEnvironment] = useState<EnvironmentKey>("production");
  const [customRange, setCustomRange] = useState<CustomRange>(DEFAULT_CUSTOM_RANGE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const storedRange = window.localStorage.getItem(RANGE_KEY) as RangeKey | null;
      if (storedRange && RANGES.includes(storedRange)) setRange(storedRange);
      const storedEnv = window.localStorage.getItem(ENV_KEY) as EnvironmentKey | null;
      if (storedEnv && ENV_BY_KEY[storedEnv]) setEnvironment(storedEnv);
      const storedCustom = window.localStorage.getItem(CUSTOM_KEY);
      if (storedCustom) {
        const parsed = JSON.parse(storedCustom) as CustomRange;
        if (parsed?.start && parsed?.end) setCustomRange(parsed);
      }
    } catch {
      /* storage unavailable — keep defaults */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(RANGE_KEY, range);
      window.localStorage.setItem(ENV_KEY, environment);
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(customRange));
    } catch {
      /* ignore */
    }
  }, [ready, range, environment, customRange]);

  const value = useMemo(
    () => ({ range, setRange, environment, setEnvironment, customRange, setCustomRange }),
    [range, environment, customRange],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return value;
}

export function EnvironmentSelect() {
  const { environment, setEnvironment } = useWorkspace();
  const meta = ENV_BY_KEY[environment];
  return (
    <label className={styles.envSwitch} title={`${meta.label} · ${meta.status}`}>
      <span className={styles.envDot} data-tone={meta.tone} aria-hidden="true" />
      <span className={styles.envLabel}>Env</span>
      <select
        className={styles.envSelect}
        value={environment}
        onChange={(event) => setEnvironment(event.target.value as EnvironmentKey)}
        aria-label="Environment"
      >
        {ENVIRONMENTS.map((option) => (
          <option key={option.key} value={option.key}>{option.short}</option>
        ))}
      </select>
      <Icon name="chevronDown" size={11} />
    </label>
  );
}

export function WorkspaceControls() {
  const { range, setRange, customRange, setCustomRange } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CustomRange>(customRange);
  const [error, setError] = useState<string | null>(null);

  const onRange = (next: RangeKey) => {
    if (next === "Custom") {
      setDraft(customRange);
      setError(null);
      setOpen(true);
      return;
    }
    setRange(next);
  };

  const applyCustom = () => {
    if (!draft.start || !draft.end) {
      setError("Choose both dates.");
      return;
    }
    if (draft.start > draft.end) {
      setError("The start date must be before the end date.");
      return;
    }
    setCustomRange(draft);
    setRange("Custom");
    setOpen(false);
  };

  return (
    <>
      <RangeTabs value={range} onChange={onRange} />
      <span className={styles.rangeCaption}>{getRangeCaption(range, customRange)}</span>
      <span className={styles.mobileEnv}><EnvironmentSelect /></span>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Custom range"
        subtitle="The whole workspace follows this window."
        width={460}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn btnPrimary" onClick={applyCustom}>Apply range</button>
          </>
        }
      >
        <div className={styles.customGrid}>
          <label>
            <span className="eyebrow">Start date</span>
            <input
              className="input"
              type="date"
              value={draft.start}
              onChange={(event) => setDraft((current) => ({ ...current, start: event.target.value }))}
            />
          </label>
          <label>
            <span className="eyebrow">End date</span>
            <input
              className="input"
              type="date"
              value={draft.end}
              onChange={(event) => setDraft((current) => ({ ...current, end: event.target.value }))}
            />
          </label>
        </div>
        {error && <p className={styles.customError} role="alert">{error}</p>}
        <p className={styles.customHint}>Demo data is regenerated for the selected window.</p>
      </Modal>
    </>
  );
}
