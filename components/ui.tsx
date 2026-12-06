"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { RANGES, type RangeKey } from "@/lib/data";
import { Icon } from "./Icons";
import styles from "./Ui.module.css";

/* ------------------------------------------------------------------ */
/* Copy with feedback                                                  */
/* ------------------------------------------------------------------ */

export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = useCallback(
    async (value: string, key = "default") => {
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      } catch {
        const el = document.createElement("textarea");
        el.value = value;
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        el.remove();
      }
      setCopied(key);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), timeout);
    },
    [timeout],
  );

  return { copied, copy };
}

export function CopyButton({
  value,
  label = "Copy",
  className,
  compact,
}: {
  value: string;
  label?: string;
  className?: string;
  compact?: boolean;
}) {
  const { copied, copy } = useCopy();
  const done = copied !== null;
  return (
    <button
      type="button"
      className={[compact ? "btnIcon" : "btn", className].filter(Boolean).join(" ")}
      onClick={() => copy(value)}
      title={`${label}: ${value}`}
      aria-label={label}
    >
      <Icon name={done ? "check" : "copy"} size={13} />
      {!compact && <span aria-live="polite">{done ? "Copied" : "Copy"}</span>}
      {compact && <span className="srOnly" aria-live="polite">{done ? "Copied" : ""}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control / range tabs                                      */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={["tabs", className].filter(Boolean).join(" ")} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          className="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function RangeTabs({ value, onChange }: { value: RangeKey; onChange: (r: RangeKey) => void }) {
  return (
    <Segmented
      ariaLabel="Time range"
      value={value}
      onChange={onChange}
      options={RANGES.map((r) => ({ value: r, label: r }))}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */

function useOverlay(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null);

    const first = focusables()[0];
    window.setTimeout(() => first?.focus(), 20);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreRef.current?.focus?.();
    };
  }, [open, onClose]);

  return panelRef;
}

function Overlay({
  open,
  onClose,
  labelledBy,
  variant,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant: "drawer" | "modal";
  children: ReactNode;
}) {
  const panelRef = useOverlay(open, onClose);
  if (!open) return null;
  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        className={variant === "drawer" ? styles.drawer : styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  return (
    <Overlay open={open} onClose={onClose} labelledBy={titleId} variant="drawer">
      <header className={styles.drawerHead}>
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className="btnIcon" onClick={onClose} aria-label="Close panel">
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className={styles.drawerBody}>{children}</div>
      {footer && <div className={styles.drawerFoot}>{footer}</div>}
    </Overlay>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 480,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const titleId = useId();
  return (
    <Overlay open={open} onClose={onClose} labelledBy={titleId} variant="modal">
      <div className={styles.modalHead} style={{ maxWidth: width }}>
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className="btnIcon" onClick={onClose} aria-label="Close dialog">
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className={styles.modalBody} style={{ maxWidth: width }}>{children}</div>
      {footer && <div className={styles.modalFoot} style={{ maxWidth: width }}>{footer}</div>}
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function Delta({ value, suffix = "%" }: { value: number; suffix?: string }) {
  const positive = value >= 0;
  return (
    <span className={positive ? "pill pillGood" : "pill pillBad"}>
      <Icon name={positive ? "arrowUpRight" : "chevronDown"} size={11} />
      {positive ? "+" : ""}
      {value.toFixed(1)}
      {suffix}
    </span>
  );
}

export function StatusText({ tone, children }: { tone: "good" | "warn" | "bad" | "muted"; children: ReactNode }) {
  const cls = tone === "good" ? styles.good : tone === "warn" ? styles.warn : tone === "bad" ? styles.bad : styles.neutral;
  return <span className={cls}>{children}</span>;
}

export function JsonView({ data }: { data: Record<string, unknown> }) {
  return (
    <pre className={styles.json}>
      <code>{JSON.stringify(data, null, 2)}</code>
    </pre>
  );
}
