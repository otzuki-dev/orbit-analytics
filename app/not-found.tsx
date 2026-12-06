import Link from "next/link";
import { Icon } from "@/components/Icons";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <div className={styles.wrap}>
      <div className={`card ${styles.panel}`}>
        <span className={styles.code}>404</span>
        <h1>This page drifted out of orbit</h1>
        <p>The route does not exist, was renamed, or belongs to another workspace.</p>
        <div className={styles.actions}>
          <Link href="/" className="btn btnPrimary">
            <Icon name="grid" size={13} /> Back to overview
          </Link>
          <Link href="/analytics" className="btn">
            <Icon name="activity" size={13} /> Browse events
          </Link>
        </div>
        <p className={styles.hint}>
          Tip: press <kbd>⌘K</kbd> to search tenants, events, invoices and pages.
        </p>
      </div>
    </div>
  );
}
