# ORBIT — portfolio copy (EN)

A concept executive workspace for a multi-tenant SaaS: seven modules, two themes
and a complete operating loop — from events and pipelines to tenants, security
and invoices. Next.js 16, React 19, hand-built SVG charts, and no UI or chart
library.

Every company, person, invoice and metric is fictional. This is a concept, not a
commercial product.

---

## Short version (project card)

**ORBIT** is a concept desk for the CTO/COO of a fictional SaaS platform. Revenue,
event telemetry, tenant health, ingestion pipelines, security and billing meet in
one interface. Seven modules, two complete themes, a command palette, an
environment switch, live range tabs, filters, sorting, pagination, CSV export and
invoice downloads. It is built on Next.js 16 and React 19; the charts are
hand-written SVG and the runtime dependencies are only `next`, `react` and
`react-dom`.

**Stack:** Next.js 16.4 (App Router, Turbopack) · React 19.3 · TypeScript 5.7 · CSS Modules + design tokens · hand-built SVG
**Role:** design, front-end, content — OTZUKI
**Year:** 2026

---

## Long version (case study)

### Brief

A SaaS team usually watches its product through half a dozen windows: billing,
product analytics, monitoring, security, customer health. The reason revenue
moved gets lost between them. ORBIT collects those signals into one desk where
the answer reads along the chain "event → pipeline → tenant → invoice" instead of
five browser tabs.

Constraints: no UI kit and no chart library, two themes on one set of components,
and a mobile version designed as a first-class scenario rather than a compressed
desktop.

### Solution

**The shell.** A persistent sidebar with the workspace and seven sections, and a
topbar with search, a live infrastructure ticker, a UTC clock and alerts. The
command palette (`⌘K` / `Ctrl+K`) searches pages, tenants, events and invoices
without a reload or losing context.

**Seven modules.**

| Module | What it shows |
| --- | --- |
| Executive Overview | MRR, active tenants, ingested events, net revenue retention, ARR distribution, anomaly stream |
| Analytics & Events | Event stream, activation funnel, payloads, volume by event |
| Customers & Accounts | Tenant telemetry, health score, owners and contacts |
| Ingestion Pipelines | Throughput, latency, ingestion stages, Kafka lag |
| Security & Access | Sessions, API keys, policies, audit events |
| Billing & Invoices | MRR, committed usage, collection channels, invoice registry |
| Settings | Profile, notifications, workspace and theme |

**A chain, not a set of screens.** Overview answers "what is happening", Analytics
"why", Customers "for whom", Pipelines "where is the bottleneck", Security "who
touched what", Billing "what does it cost". Every module shares one sidebar, one
search and one component set; jumping from the palette to a tenant or an invoice
takes one query.

**Data that follows the controls.** The topbar environment switch (Production /
Staging / Sandbox) re-scopes the whole workspace: MRR, tenants, charts, invoice
registry, pipelines and audit stream. The range tabs (1H / 24H / 7D / 30D /
Quarter / Custom) recompute the series and window metrics; Custom opens a date
range picker. Both choices persist between sessions.

**Two themes.** Executive Precision is deep navy, indigo and mint positive.
Telemetry Cyan is a colder cyan with higher contrast. Themes are a set of semantic
tokens, not two sets of components; the choice persists in localStorage and is
applied before first paint, so there is no flash.

**Mobile.** Off-canvas navigation with scroll locking, a reflowed KPI grid,
horizontally scrollable tables with an edge affordance, touch targets of at least
44 px, safe-area padding and tooltips that stay inside the viewport.

### Engineering notes

- **Zero UI and chart libraries.** Runtime dependencies are only `next`, `react`
  and `react-dom`. Charts are SVG, icons are an inline sprite, styles are CSS
  Modules.
- **Tokens, not theme forks.** `app/themes.css` holds the semantic variables;
  `data-theme` on `<html>` switches the whole palette.
- **Deterministic demo data.** `lib/data.ts` generates series, tenants, events and
  invoices from a seed: numbers stay stable between reloads.
- **One state source.** `components/Workspace.tsx` keeps the range, environment
  and custom dates in context and localStorage; every module reads and recomputes
  from the same scoped data.
- **Accessible.** Semantic landmarks, a skip link, focus trapping in overlays,
  `aria-live`, keyboard-accessible tooltips and `prefers-reduced-motion`.
- **Responsive.** Dedicated layouts for phone, tablet and desktop, with no
  horizontal overflow.
- **Promo without screen recording.** Both films are captured frame by frame from
  the real app at 60 fps: Playwright sets the scroll and interactions, and each
  frame is taken at exactly 1/60 s. Scroll, palette typing and the radial theme
  change are repeatable and independent of the capture machine's frame rate.

### Promo package

- `video/preview.mp4` — 39.6 s, 1920×1080, 60 fps, silent: intro → Overview →
  command palette → Billing → mobile mockup → theme change → outro.
- `video/reel.mp4` — 22.8 s, 1080×1920, 60 fps, silent: intro → Overview →
  search → Security → theme change → outro.

### What to tell in the case

1. One workspace instead of six services: the revenue drop is visible along
   "event → pipeline → tenant → invoice".
2. No chart or UI library: every chart, icon and state is hand-built.
3. The two themes are one token layer, not skins: components do not know which
   theme is active.
4. Mobile is its own scenario: off-canvas navigation, reflowed KPIs and tables,
   touch-sized controls.
5. The promo films are frame-accurate, not screen-recorded: scroll and theme
   changes are repeatable and independent of the capture machine.

---

## Tags

`Next.js` `React` `TypeScript` `CSS Modules` `SVG` `Dashboard` `Data Visualization`
`Design System` `Responsive` `Accessibility` `SaaS` `UI/UX`

---

Design & code — **OTZUKI** · 2026
