# ORBIT — кейс для портфолио

## Русский

### Коротко

ORBIT — концепт executive-дашборда для multi-tenant SaaS от OTZUKI: один воркспейс, в котором сходятся выручка, телеметрия событий, здоровье клиентов, ingestion-пайплайны, безопасность и биллинг. Семь модулей, две темы, полностью рабочие фильтры, таблицы, поиск и экспорт — на Next.js 16, React 19 и собственных SVG-графиках без единой UI- или chart-библиотеки.

### Подробно

Продукт задуман как рабочий стол CTO/COO: руководителю не нужно переключаться между шестью сервисами, чтобы понять, почему упала выручка — причина видна в связке «события → пайплайн → тенант → счёт». Отсюда структура: Executive Overview даёт сводку, Analytics показывает поток событий и воронку активации, Customers — объём телеметрии и здоровье аккаунтов, Pipelines — пропускную способность и latency, Security — сессии, ключи и аудит, Billing — MRR, committed usage и реестр инвойсов. Settings замыкает продукт: профиль, уведомления, воркспейс и переключатель тем.

Дизайн построен на тёмной «executive» палитре: глубокий навy, индиго-акцент, мятный positive и моноширинные цифры, чтобы метрики выстраивались в колонки. Все цвета вынесены в семантические токены, поэтому вторая тема (Telemetry Cyan) включается без правок компонентов. Интерфейс собран на CSS Modules, графики — самописный SVG с клавиатурной навигацией по точкам и тултипами, иконки — инлайновый спрайт. Никаких chart- и UI-библиотек: только `next`, `react` и `react-dom` в зависимостях.

Мобильная версия проектировалась как полноценный сценарий, а не урезанная копия: off-canvas-навигация с блокировкой скролла, перестроение KPI-сетки, прокручиваемые таблицы с индикацией края, 44-пиксельные тап-таргеты, safe-area-отступы и тултипы, которые не выходят за экран. Проверено от 320 до 1440 px — горизонтального переполнения нет.

### Что внутри

- 7 модулей и 37 файлов исходников (~10 600 строк TS/TSX/CSS).
- Все цифры в интерфейсе — сгенерированные демо-данные, а не реальные показатели.
- Command palette с поиском по страницам, тенантам, событиям и инвойсам.
- Переключатель среды (Production / Staging / Sandbox) и диапазоны 1H–Custom пересчитывают KPI, графики, таблицы и реестры; Custom открывает выбор дат, выбор сохраняется.
- Живой тикер инфраструктуры, UTC-часы, пауза live-фида.
- Сортировка, фильтры, пагинация, CSV-экспорт и скачивание счетов.
- Две темы с сохранением выбора, профиль, тумблеры уведомлений.
- Кастомная 404, favicon, Apple icon и OG-изображение 1200×630.
- Интерактивные фильтры, сортировка, пагинация, поиск, CSV-экспорт и скачивание счетов.

### Стек

Next.js 16.4 (App Router, Turbopack) · React 19.3 · TypeScript 5.7 · CSS Modules + design tokens · самописный SVG для графиков · Geist / Hanken Grotesk / JetBrains Mono.

---

## English

### Short

ORBIT is a concept executive dashboard by OTZUKI for multi-tenant SaaS: one workspace where revenue, event telemetry, tenant health, ingestion pipelines, security and billing meet. Seven modules, two themes, working filters, tables, search and exports — built with Next.js 16, React 19 and hand-drawn SVG charts, with no UI or chart library.

### Long

The product is designed as a CTO/COO desk: a leader should not have to jump between six services to understand why revenue dipped — the answer is visible along the chain "events → pipeline → tenant → invoice". Hence the structure: Executive Overview summarises, Analytics exposes the event stream and activation funnel, Customers covers telemetry volume and account health, Pipelines shows throughput and latency, Security holds sessions, keys and audit, Billing carries MRR, committed usage and the invoice registry. Settings completes the product with profile, notifications, workspace details and a theme switcher.

The visual system is a dark executive palette: deep navy, indigo accent, mint positive and monospaced numerals so metrics align in columns. Every colour is a semantic token, which is why the second theme (Telemetry Cyan) ships without touching a component. The UI is built with CSS Modules; charts are custom SVG with keyboard navigation and tooltips; icons are an inline sprite. The dependency list is just `next`, `react` and `react-dom`.

Mobile was designed as a first-class scenario, not a stripped copy: off-canvas navigation with scroll locking, reflowing KPI grids, horizontally scrollable tables with an edge affordance, 44px touch targets, safe-area padding and tooltips clamped to the viewport. Verified from 320 to 1440 px — no horizontal overflow.

### Inside

- 7 modules across 37 source files (~10,600 lines of TS/TSX/CSS).
- Command palette searching pages, tenants, events and invoices.
- Environment switch (Production / Staging / Sandbox) and range tabs from 1H to Custom recompute KPIs, charts, tables and registries; Custom opens a date picker, and the choice persists.
- Live infrastructure ticker, UTC clock, pausable live feed.
- Sorting, filters, pagination, CSV export and invoice downloads.
- Two persisted themes, profile form, notification toggles.
- Custom 404, favicon, Apple icon and a 1200×630 OG image.
- Interactive filters, sorting, pagination, search, CSV export and invoice downloads.

### Stack

Next.js 16.4 (App Router, Turbopack) · React 19.3 · TypeScript 5.7 · CSS Modules + design tokens · custom SVG charts · Geist / Hanken Grotesk / JetBrains Mono.

---

## Скриншоты / Screenshots

| Desktop | Mobile |
| --- | --- |
| ![Overview](screenshots/desktop/overview.png) | ![Overview mobile](screenshots/mobile/overview.png) |

Больше — в `screenshots/desktop`, `screenshots/mobile` и `screenshots/hero`.
More in `screenshots/desktop`, `screenshots/mobile` and `screenshots/hero`.

## Видео / Video

- `video/preview.mp4` — 39.6s concept film, 1920×1080 @ 60 fps.
- `video/reel.mp4` — 22.8s vertical reel, 1080×1920 @ 60 fps.
- `motion/` — deterministic capture sources (stages, device frames, Playwright pipeline).










