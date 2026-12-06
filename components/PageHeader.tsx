import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

export function PageHeader({
  title,
  description,
  badge,
  badgeTone = "live",
  children,
}: {
  title: string;
  description: string;
  badge?: string;
  badgeTone?: "live" | "indigo" | "warn";
  children?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.titleBlock}>
        <div className={styles.titleRow}>
          <h1>{title}</h1>
          {badge && (
            <span className={`chip ${badgeTone === "live" ? "chipLive" : badgeTone === "warn" ? "chipBad" : "chipIndigo"}`}>
              <span className={badgeTone === "warn" ? styles.warnDot : "liveDot"} />
              {badge}
            </span>
          )}
        </div>
        <p>{description}</p>
      </div>
      {children && <div className={styles.controls}>{children}</div>}
    </header>
  );
}
