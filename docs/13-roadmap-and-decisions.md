# 13. Roadmap, risks, and decisions

## Suggested phases

### Phase 0: Validate workflow

- Interview the planning lead, room coordinator, and day-of coordinator.
- Gather current guest/room/task formats and identify duplicated data.
- Confirm event count, guest scale, language needs, devices, connectivity, and privacy expectations.
- Prototype Today, guest detail, and room assignment flows; test with realistic scenarios.

### Phase 1: Reliable coordination core

- Workspace, membership, roles, guest directory, events, tasks, audit history, and Today dashboard.
- Shared persistence, save/error states, search, and export.

### Phase 2: Accommodation operations

- Properties, room types/blocks, requests, assignments, conflict validation, hotel handoff, arrival lists.

### Phase 3: Communications and run of show

- Call/message queue, reviewed templates, manual activity logging, schedule and day-of issue views.

### Phase 4: Integrations and refinement

- Add messaging/calendar/provider integrations only where they reduce real effort and have reliable safeguards.
- Improve analytics and automation based on observed use.

## Main risks and mitigations

| Risk | Mitigation |
|---|---|
| Teams keep updating separate spreadsheets | Make import easy and ensure core workflows are faster than the old process |
| Duplicate guest records | Search-before-create, duplicate suggestions, safe merge, stable IDs |
| Incorrect room certainty | Separate assignment from hotel confirmation and show evidence/status |
| Conflicting concurrent edits | Version checks, explicit conflict resolution, audit trail |
| Too many features overwhelm users | Role-aware views, progressive disclosure, task-based navigation |
| Sensitive data is over-shared | Least privilege, redacted exports, minimal collection |
| Bulk message reaches wrong guests | Preview, recipient count, exclusions, human approval, idempotency |
| Network failure on event day | Cached run sheet, visible sync time, printed fallback, reconciliation process |

## Decisions to confirm before implementation

- Who owns the workspace and who can invite or remove members?
- Expected guest count, number of properties, event count, and planning team size?
- Which languages, date formats, currencies, and time zones are needed?
- Are rooms individually numbered or allocated by room type/block?
- Which hotel confirmations can be imported, and how are changes received?
- Which messaging channels are approved, and will the first version send or only draft/log?
- What information may be visible to each coordinator role?
- How long should personal data remain after the wedding?
- What connectivity and device constraints exist at venues?
- What deployment environment and technical stack are preferred?

## Decision log

| Date | Decision | Status | Rationale / follow-up |
|---|---|---|---|
| 2026-12-01 | Treat this as a shared wedding operations hub with a canonical source of truth | Proposed | Based on the stated need for coordinated updates across guest, room, and planning views |
| 2026-12-01 | Keep room assignment separate from hotel confirmation | Proposed | Prevents an internal plan from being mistaken for an external booking |
| 2026-12-01 | Begin with manual assignment and reviewed communication workflows | Proposed | Keeps humans in control while validating workflows and provider needs |
