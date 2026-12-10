# IMMO ONE DZ — Super Admin console

Next.js 16 (App Router) frontend for the IMMO ONE DZ platform. The application
currently ships a single role — **super administrator** — plus the public
landing page and sign-in screen. French, English and Arabic (RTL) are supported.
The landing page is fully localized and exposes an in-page FR / EN / AR switcher
that keeps the current anchor when the locale changes.

## Run

The starter works with npm or pnpm.

```bash
npm install
npm run dev
# or
corepack enable && pnpm install && pnpm dev
```

Open:

- landing page — <http://localhost:3000/fr>
- super-admin sign-in — <http://localhost:3000/fr/login>
- console — <http://localhost:3000/fr/admin>

Mocks are enabled by default (`NEXT_PUBLIC_USE_MOCKS` unset). The app runs
without a backend. Set `NEXT_PUBLIC_USE_MOCKS=false` and `NEXT_PUBLIC_API_URL`
to target the identity service.

## Demo account (mocks only)

| Email | Role | Home |
| --- | --- | --- |
| `superadmin@immo.dz` | Super administrator | `/admin` |

Any password is accepted in mock mode. Agency-side roles (agency admin, manager,
agent) and their workspaces were removed: agencies are now managed exclusively
from the super-admin console.

## Routes

| Route | Screen |
| --- | --- |
| `/{locale}` | Public landing page |
| `/{locale}/login` | Super-admin sign-in |
| `/{locale}/admin` | Dashboard: KPI cards, growth chart, plan donut, recent agencies |
| `/{locale}/admin/overview` | Operational overview: validation queue, plans, integration status |
| `/{locale}/admin/agencies` | Agency list: search, status/city/plan filters, pagination, approve/reject/suspend/reactivate, edit modal |
| `/{locale}/admin/subscriptions` | Subscriptions table + offer cards; renew/suspend/manage and add/edit offer modals |
| `/{locale}/admin/statistics` | Revenue bars, plan donut, subscription status distribution, growth |
| `/{locale}/admin/settings` | General, notifications, security and billing accordions |
| `/{locale}/admin/plans` | Redirects to `/admin/subscriptions?tab=offers` |

## What is real vs. simulated

| Capability | Source |
| --- | --- |
| Agencies (`GET /agencies`, approve/reject/suspend) | Documented identity-service endpoints; mocked locally by default |
| Plan catalogue (`GET /plans`, `PATCH /plans/{id}`) | Documented endpoint; seeded in mock mode |
| Agency updates | `ADMIN_CAPABILITIES.updateAgency` — mock-only until the backend exposes `PATCH /agencies/{id}` |
| Create offer | `ADMIN_CAPABILITIES.createPlan` — mock-only until `POST /plans` exists |
| Subscriptions (list, renew, cancel, update) | `ADMIN_CAPABILITIES.manageSubscriptions` — derived from agencies + plans in mock mode; no backend endpoint yet |
| Revenue / analytics | Derived from plans and subscription rows; labelled as estimates in the UI |
| Platform settings | `ADMIN_CAPABILITIES.platformSettings = false`; persisted in `localStorage` only and clearly marked |

Missing integrations render an explicit warning and, in real mode, API calls fail
with a `missing_integration` (HTTP 501) error instead of pretending to save.

Mock data is persisted in `localStorage` under `immo.mock.db.v3`. Clearing this
key reseeds 16 agencies, 3 plans and their subscriptions.

## Architecture

```
app/[locale]/            routes and layouts
components/admin/        console shell, views, charts, form primitives
components/landing/      public landing page sections
components/ui/           shared presentation primitives
lib/api/                 typed API adapters (admin.ts is the console boundary)
lib/auth/                session storage and role helpers
lib/config/              public runtime configuration
i18n/                    locale routing and message loading
messages/                fr/en/ar translations; landing/ holds per-locale landing copy
```

Charts are lightweight SVG/CSS components — no chart library is installed.
All API access goes through `lib/api/client.ts`, which centralizes base URL,
bearer token, timeout, refresh and error normalization.

## API contract expected from the backend

Every request goes through `NEXT_PUBLIC_API_URL` under `/api/v1`:

| Method | Path | Used by |
| --- | --- | --- |
| POST | `/auth/login` | sign-in |
| POST | `/auth/refresh` | token refresh |
| GET | `/agencies?status={pending\|active\|suspended}&page_size=200` | agency list |
| POST | `/agencies/{id}/approve` | validate / reactivate |
| POST | `/agencies/{id}/reject` | reject pending |
| POST | `/agencies/{id}/suspend` | suspend active |
| PATCH | `/agencies/{id}` | edit agency (not yet available) |
| GET | `/plans?page_size=50` | plan catalogue |
| PATCH | `/plans/{id}` | edit plan |
| POST | `/plans` | create offer (not yet available) |
| GET | `/subscriptions` | subscription list (not yet available) |
| POST | `/subscriptions/{id}/renew` | renewal (not yet available) |
| POST | `/subscriptions/{id}/cancel` | suspension (not yet available) |
| PATCH | `/subscriptions/{id}` | plan/status update (not yet available) |
| GET | `/analytics/platform` | platform analytics (not yet available) |

Types live in `lib/api/types.ts`. When the backend publishes `openapi.yaml`,
replace them with generated types.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
