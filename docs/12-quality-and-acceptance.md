# 12. Quality and acceptance plan

## Quality areas

### Functional

Verify guest creation/search, RSVP, tasks, assignment, inventory counts, hotel confirmation tracking, communication logging, schedule changes, and exports.

### Consistency

Verify that one canonical edit appears in every dependent view, stale updates are detected, conflicts are reviewable, and retries do not create duplicate records or sends.

### Permission

Verify each role can access only intended records, fields, actions, and exports, including direct API requests and shared links.

### Usability

Observe representative users completing the top workflows on a phone and desktop without coaching. Include users who are not frequent app users. Measure task completion, time, errors, and confidence.

### Accessibility

Check keyboard access, screen-reader labels, focus order, contrast, touch target size, status wording, and zoom/reflow.

### Resilience

Exercise weak network, offline viewing, failed saves, session expiry during editing, provider timeout, and restoration from backup.

## Critical end-to-end scenarios

1. Add a guest, record an RSVP, create an accommodation request, assign a room, and see the correct status in all views.
2. Two users edit overlapping records; the app exposes conflict and preserves both intents.
3. Hotel changes a room confirmation; coordinator updates the record and affected guest follow-up is clear.
4. Guest changes arrival date; date mismatch is found before the rooming list is sent.
5. A bulk message has an invalid recipient or missing template field; send is blocked with a clear correction.
6. User loses connectivity during an edit; content is preserved and sync state remains visible.
7. Unauthorized role attempts to open a restricted note or export; access is denied.
8. Day-of user finds a guest and marks arrival on a small screen.

## Release readiness checklist

- Core flows work on supported mobile and desktop browsers.
- No silent data loss in save, conflict, or offline scenarios.
- Permissions have been reviewed with actual team roles.
- Backup and restore have been exercised.
- Exports contain only expected fields and are timestamped.
- Critical warnings are actionable and explain their cause.
- The planning team has tested the app with sample data before importing real guest information.
- A fallback contact and printed run sheet are available.
