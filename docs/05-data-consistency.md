# 5. Data consistency and session behavior

## Goal

An authorized update should flow to every view using that record, while preventing silent loss, stale overwrites, and confusion about whether a change has saved.

## Single source of truth

Store each fact once in its canonical record. Views such as the guest list, room board, dashboard, and event run sheet should query or subscribe to those records. Avoid maintaining independent editable copies of the same guest arrival date or room status.

Derived summaries may be cached for speed, but they must be rebuildable from canonical records and refreshed when a source changes.

## User session behavior

- Authenticate users and bind each session to a user, workspace, role, and expiry policy.
- Re-check access on sensitive operations; hiding a button is not authorization.
- If a session expires during editing, preserve the local draft and explain how to resume after sign-in.
- When workspace membership is removed or changed, refresh authorization promptly.
- Make current workspace and user identity visible so edits land in the intended plan.

## Save behavior

- Use explicit save for multi-field high-impact forms or reliable autosave with a clear `Saving…`, `Saved`, or `Could not save` state.
- Never show success before the server confirms persistence.
- Retry transient failures safely using idempotency keys or equivalent request identifiers.
- Preserve unsaved input after a network error and offer retry.
- Validate critical constraints server-side as well as in the UI.

## Concurrent edits

- Each record should carry a version or updated timestamp.
- On save, detect whether the record changed since the editor loaded it.
- For non-overlapping field changes, merge safely where practical.
- For conflicting changes to the same important field, show both values, who changed them, and allow an explicit resolution.
- Never silently use last-write-wins for room assignments, dates, contact routes, or confirmation states.

## Live updates

- Notify open clients when shared records change.
- Display a small, understandable “updated by X” indicator where changes affect current work.
- Re-fetch or reconcile changes when returning to a screen after backgrounding.
- Indicate stale/offline data clearly; do not present cached data as current without qualification.

## Offline and weak connectivity

- Support read-only cached access for essential day-of information where feasible.
- Queue safe edits locally with a visible pending-sync state.
- Do not allow risky conflicting room changes to appear confirmed offline; mark them pending and require server reconciliation.
- Resolve sync conflicts explicitly and preserve the user’s draft.
- Provide a printable/exportable contingency run sheet for critical operations.

## Audit and undo

- Record actor, timestamp, entity, action, and a safe before/after summary for consequential updates.
- Avoid storing sensitive message contents or private notes in broad audit feeds.
- Provide undo for reversible recent edits and a history view for room, guest, and schedule changes.
- Treat external actions such as a sent message as non-reversible; show that clearly and provide a correction workflow.

## Consistency scenarios to design for

1. One coordinator changes a guest’s arrival date while another is assigning rooms.
2. A room is released while a hotel handoff is being prepared.
3. A user edits offline and another user changes the same record online.
4. A hotel confirmation arrives after a proposed assignment has changed.
5. A user’s access is revoked while a sensitive record is open.
6. A message send times out and the provider’s result is unknown; prevent accidental duplicate sends by checking delivery status.
