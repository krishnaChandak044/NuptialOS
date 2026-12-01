# NuptialOS

NuptialOS is a proposed private, installable Progressive Web App (PWA) for planning and running a multi-event wedding. It is designed for busy family and coordination teams that need one dependable place for guest information, room assignments, tasks, vendors, communications, schedules, and day-of changes. The same hosted app and shared database serve iPhone, Android, and desktop users; access is invitation-only, with no public app-store release required.

This repository contains both the product/engineering blueprint (`docs/`) and the **Next.js (App Router, TypeScript) + SQLite/Drizzle** PWA implementation (`src/`).

## Quick start (local)

```bash
npm install
npx drizzle-kit push --force
npm run db:seed
npm run dev
```

Open `http://localhost:3000/login` and sign in with any seeded demo role (password: `nuptialos-demo`):
- `lead@nuptialos.app` (Planning lead)
- `rooms@nuptialos.app` (Accommodation coordinator)
- `family@nuptialos.app` (Family coordinator)
- `dayof@nuptialos.app` (Day-of coordinator)
- `viewer@nuptialos.app` (Read-only viewer)

## Start here

1. Read [Product vision](docs/01-product-vision.md).
2. Review [Product requirements](docs/02-product-requirements.md) and [UX and interaction design](docs/03-ux-and-interaction.md).
3. Review [PWA and platform delivery](docs/14-pwa-and-platform-delivery.md) for installation and iOS/Android behavior.
4. Use [Domain model](docs/04-domain-model.md) and [Data consistency](docs/05-data-consistency.md) to guide implementation.
5. Follow [Room management](docs/06-room-management.md) for the critical accommodation workflow.
6. Consult [Security and privacy](docs/10-security-and-privacy.md) before storing real guest data.

## Documentation map

| Document | Purpose |
|---|---|
| [Product vision](docs/01-product-vision.md) | Audience, goals, principles, and product boundaries |
| [Product requirements](docs/02-product-requirements.md) | Functional scope, release phases, and acceptance criteria |
| [UX and interaction design](docs/03-ux-and-interaction.md) | Navigation, flows, accessibility, and error recovery |
| [Domain model](docs/04-domain-model.md) | Core entities, relationships, and lifecycle states |
| [Data consistency](docs/05-data-consistency.md) | Shared updates, autosave, conflicts, offline behavior, and audit history |
| [Room management](docs/06-room-management.md) | Inventory, assignment, validation, hotel handoff, and arrivals |
| [Communications](docs/07-communications.md) | Calls, message drafts, consent, delivery, and follow-up |
| [Event-day operations](docs/08-event-day-operations.md) | Run sheets, roles, incidents, and live changes |
| [Analytics and dashboards](docs/09-dashboards-and-reporting.md) | Attention queues and operational reporting |
| [Security and privacy](docs/10-security-and-privacy.md) | Access control, data minimization, retention, and safeguards |
| [Technical architecture](docs/11-technical-architecture.md) | Suggested application architecture and integration boundaries |
| [Quality plan](docs/12-quality-and-acceptance.md) | Verification strategy and release readiness |
| [Delivery roadmap](docs/13-roadmap-and-decisions.md) | Phasing, risks, open questions, and decision log |
| [PWA and platform delivery](docs/14-pwa-and-platform-delivery.md) | Private hosting, installation on iOS/Android, support, and platform constraints |

## Product promise

Every team member should be able to answer: **What needs attention now, who owns it, and what is the next action?** A guest or room detail should be entered once and reflected consistently in every relevant view. The system should make uncertainty visible instead of silently presenting guesses as confirmed facts.

## Status

The product direction is a private, mobile-first PWA. Other requirements and architecture choices are proposals to validate with the family, coordinators, venues, and hotels before implementation.
