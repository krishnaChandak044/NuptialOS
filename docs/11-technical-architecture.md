# 11. Technical architecture

## Architecture goals

- One canonical data store for shared records.
- Server-enforced access and validation.
- Reliable synchronization across authorized clients.
- Practical export and backup options.
- Clear boundaries around external hotel, messaging, and calendar integrations.

## Suggested logical components

1. **Client application:** responsive web app or installable PWA for desktop and mobile.
2. **Application API:** authentication, authorization, validation, workflows, and export generation.
3. **Relational database:** transactional records and constraints for guests, events, tasks, properties, and assignments.
4. **Realtime delivery:** notifications that records changed; clients re-fetch authorized canonical data.
5. **Background jobs:** reminders, export generation, provider callbacks, and retry queues.
6. **Object storage:** controlled attachments and generated exports.
7. **Integration adapters:** messaging, email, calendar, or hotel interfaces behind explicit provider boundaries.

Technology choice should follow the implementer’s skills and hosting constraints; this document does not mandate a vendor or framework.

## API behavior

- Validate workspace scope and permissions on every request.
- Use stable IDs and version numbers.
- Make create/send operations idempotent where retries could duplicate effects.
- Return structured validation errors that the UI can map to fields and next steps.
- Support pagination and filtered search for larger guest lists.
- Keep external provider status and internal planning status separate.

## Realtime strategy

Send change notifications with entity type, ID, version, and safe metadata. Clients fetch the record through normal authorization. Do not broadcast sensitive record contents to every workspace member.

## Data architecture notes

- Use transactions for assignment and inventory updates that must remain consistent.
- Enforce critical overlap/capacity rules server-side.
- Use soft delete/archive where history and recovery matter.
- Store timestamps in UTC with explicit event/property timezone context; keep stay dates date-only where appropriate.
- Keep audit events append-only for normal application flows.

## Integration boundaries

- Hotel: import/export first; direct booking requires a supported and tested hotel integration.
- Messaging: provider adapter with opt-out, send status, idempotency, and manual review.
- Calendar: one-way export/subscription initially; define conflict handling before two-way sync.
- File exports: scope, redact, timestamp, and audit.

## Operations

Before real use, define backups, restore drills, error monitoring, deployment rollback, secret rotation, data export, and support ownership. Track sync failures and provider delivery failures without collecting unnecessary personal content.
