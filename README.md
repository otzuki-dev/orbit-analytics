# ORBIT — Telemetry & Revenue Analytics

**Concept project by OTZUKI.** A portfolio concept analytics workspace for a fictional multi-tenant SaaS platform. The product, companies, people and data are invented; nothing here is a commercial product.

Seven modules cover revenue, event telemetry, tenant health, ingestion pipelines, security and billing — all built as a single Next.js app with no chart library, no UI kit and no external state manager.

## Preview

[![ORBIT — executive analytics workspace](portfolio/video/cover-16x9.jpg)](portfolio/video/preview.mp4)

**Live preview:** [otzuki-dev.github.io/orbit-analytics](https://otzuki-dev.github.io/orbit-analytics/) · **Film:** [39.6 s, 60 fps](portfolio/video/preview.mp4) · **Reel:** [22.8 s, 9:16](portfolio/video/reel.mp4) · **Deck:** [14 slides](portfolio/presentation.pdf)

## Highlights

- **7 modules** — Executive Overview, Analytics & Events, Customers & Accounts, Ingestion Pipelines, Security & Access, Billing & Invoices, Settings.
- **Two themes** — *Executive Precision* (indigo) and *Telemetry Cyan*, switchable in Settings and persisted in `localStorage`.
- **Workspace-aware demo data** — the topbar environment switch (Production / Staging / Sandbox) re-scopes KPIs, charts, accounts, invoices, pipelines and audit events. The range tabs (1H / 24H / 7D / 30D / Quarter / Custom) recompute the series and window metrics; Custom opens a date-range picker. Both choices persist.
- **Working interactions** — command palette (`⌘K` / `Ctrl+K`), date-range tabs, search, filters, sortable tables, pagination, CSV/statement export, invoice downloads, drawer detail views, theme picker, notification toggles.
- **Custom SVG charts** — area charts with keyboard-accessible tooltips, sparklines, bar sparks and donuts, all drawn from generated series.
- **Responsive** — off-canvas navigation, stacked KPI cards, scrollable data tables, touch-sized controls and safe-area padding.
- **Accessibility** — semantic landmarks, skip link, focus trapping in overlays, `aria-live` feedback, `prefers-reduced-motion`, keyboard focus and reduced-motion support.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16.4 (App Router, Turbopack) |
| UI | React 19.3, TypeScript 5.7 |
| Styling | CSS Modules + CSS custom properties (design tokens) |
| Charts | Hand-built SVG (no chart dependency) |
| Icons | Inline SVG sprite component |
| Fonts | Geist, Hanken Grotesk, JetBrains Mono |

Runtime dependencies: `next`, `react`, `react-dom` only.

## Run

```bash
bun install        # or npm install
bun dev            # http://localhost:3102
bun run build && bun start
```

### Static preview build

GitHub Pages serves the project from `/orbit-analytics/`. A dedicated static export is available:

```bash
GITHUB_PAGES=1 bun next build   # emits out/
bun run pages:fix               # Next 16 RSC prefetch filenames
```

The build adds the `/orbit-analytics` base path, trailing slashes and a `.nojekyll` marker. Local development and the normal server build are unchanged.

## Structure

```
app/                 routes, layout, metadata, icons, 404
  settings/          theme + profile + notifications
components/          views, shell, charts, shared UI, CSS modules
lib/                 mock data, formatters, search index, asset helper
public/images/       avatar assets
portfolio/           case study, copy, screenshots, motion, video, presentation
```

## Design notes

- Colour is fully token-driven (`app/themes.css`); every surface, chart line and state resolves through semantic variables.
- Typography pairs Geist for UI, Hanken Grotesk for body copy and JetBrains Mono for every number, so metrics align.
- Data is deterministic (seeded generator), so charts and tables stay stable between reloads.
- The dev-only Next.js badge is not part of the design; portfolio assets are captured from a production build.

## Portfolio assets

- `portfolio/project-description-ru.md` / `-en.md` — short card copy and full case text.
- `portfolio/case-study.md` — RU / EN case study.
- `portfolio/screenshots/` — desktop (1440), mobile (390) and hero shots.
- `portfolio/video/preview.mp4` — 39.6 s concept film, 1920×1080 @ 60 fps; poster `cover-16x9.jpg`.
- `portfolio/video/reel.mp4` — 22.8 s vertical reel, 1080×1920 @ 60 fps; poster `cover-9x16.jpg`.
- `portfolio/motion/` — deterministic capture sources: stages, device frames and the Playwright pipeline.
- `portfolio/presentation.html` / `.pdf` — 14-slide deck (features, UI kit, advantages).

## Notes

All names, tenants, invoices and metrics are fictional demo data. `NEXT_PUBLIC_SITE_URL` can be set for absolute Open Graph URLs in production.
