# 3. UX and interaction design

## Experience objective

Make the next safe action obvious, even when the user is on a phone, interrupted, or unfamiliar with the system. Avoid dense admin screens and avoid making users remember where data was entered.

## Navigation model

Use a small primary navigation set:

- **Today:** urgent and upcoming items, exceptions, recent changes.
- **Guests:** people, households, RSVP, travel, accommodation, and follow-up.
- **Rooms:** properties, inventory, assignments, and arrivals.
- **Plan:** tasks, event schedule, vendors, and budget.
- **Messages:** calls, drafts, and follow-ups.
- **More:** reports, settings, permissions, and archived records.

On mobile, keep the core destinations available through a simple bottom navigation or compact menu. Preserve the selected event/workspace context.

## Home screen: “Today”

Prioritize actionable sections:

1. **Needs attention:** conflicts, blocked work, missing confirmations, failed saves, overdue items.
2. **Due today:** tasks and follow-ups assigned to the current user or team.
3. **Upcoming:** next event milestones and arrival/departure windows.
4. **Recent changes:** who changed key details and when.

Every card should say what happened, why it matters, who owns it, and offer a direct action. Do not rely on color alone to convey severity.

## Interaction patterns

- Keep add/edit forms short and group optional details under “More details.”
- Use inline editing only when save state and validation are unmistakable.
- Provide sensible defaults, but label inferred defaults and allow correction.
- Search by guest name, household, phone (permission gated), room, task, or vendor.
- Preserve filters when navigating back from a record.
- Use confirmation for destructive actions; provide undo for reversible actions.
- Prefer status words with definitions over unexplained colored badges.
- For high-impact operations (bulk assignment, bulk message), show a review screen with counts and affected records.

## Guest flow

1. Search for the guest or household.
2. Open a concise summary showing current event attendance, stay dates, room status, and follow-up.
3. Choose an action such as edit details, assign room, log call, or add task.
4. Save and show confirmation; update linked views without asking the user to re-enter the detail.

## Room assignment flow

1. Start from a guest needing a room or from available room inventory.
2. Show compatible room options based on capacity, dates, property, and special requirements.
3. Explain any mismatch before allowing an override; require a reason for policy exceptions.
4. Review guest group, property, room type, dates, rate if permitted, and booking state.
5. Save assignment and reflect it in all relevant lists.
6. If hotel booking is not confirmed, keep a visible “needs hotel confirmation” state and next step.

## Preventing users from getting stuck

- Every empty state should provide a clear first action and explain why the view is empty.
- Every error should use plain language, preserve entered information, and offer retry or an alternate route.
- If a workflow cannot continue, explain the blocking field and link directly to it.
- Avoid modal chains; use a full page or drawer for multi-step work with clear back and cancel actions.
- Save drafts automatically where safe and visibly indicate offline or unsaved state.
- Include “Contact coordinator” or a visible owner for unresolved operational issues.

## Accessibility and localization

- Use readable type, strong contrast, large touch targets, and visible focus indicators.
- Support keyboard navigation and screen readers for forms, status, tables, and dialogs.
- Do not communicate status with color alone.
- Use locale-aware date, time, number, and currency formatting while storing canonical values.
- Support multiple languages in UI strings if the planning group requires them.
- Treat names and address formats as flexible text, not assumptions based on one locale.

## UX instrumentation

Track only product events needed to improve task completion (for example, assignment flow abandonment, failed save, search with no result). Do not log sensitive note text, message bodies, phone numbers, or other guest content in analytics.
