# 1. Product vision

## Summary

NuptialOS is a shared wedding operations workspace for a family or small management team coordinating several events, many guests, accommodation, travel, vendors, tasks, and live event-day logistics. Its defining quality is operational clarity: one source of truth, clear ownership, visible exceptions, and quick actions that work under time pressure.

## The problem

Wedding details commonly end up split across chat threads, spreadsheets, notebooks, and individual memory. The same guest name or arrival date may be copied into multiple places. A correction then fails to reach all copies. Teams lose time checking which version is current, guests receive conflicting information, rooms are double-assigned, and urgent tasks have no clear owner.

## Product goal

Reduce coordination effort and prevent avoidable mistakes by giving the authorized team a dependable shared view of the plan and its current state.

## Primary users

- **Planning lead:** owns the plan, delegates work, resolves conflicts, and needs a high-level view.
- **Family coordinator:** manages a defined group of guests, calls, or event details.
- **Accommodation coordinator:** maintains room inventory and assignments and handles hotel handoffs.
- **Guest-facing helper:** needs a short, safe view of what to tell a guest and what follow-up is due.
- **Day-of coordinator:** needs a fast run sheet, contact directory, and issue escalation view.
- **Viewer:** needs schedules or approved information without permission to alter sensitive records.

One person may hold multiple roles. Permissions should be assigned by event or workspace, not inferred from a person’s family relationship.

## Product principles

1. **Enter once, reuse everywhere.** A guest’s current accommodation status is shared by the guest profile, room list, dashboard, and relevant run sheet.
2. **Make the next step obvious.** Every exception or incomplete record should explain what action resolves it and who owns that action.
3. **Show certainty honestly.** Proposed, requested, offered, and confirmed are different states. A planner assignment does not mean a hotel reservation is confirmed.
4. **Optimize for hurry.** Common actions take few steps, work well on mobile, and use plain language.
5. **Recover gracefully.** Prevent accidental loss, explain failures, and let people undo reversible changes.
6. **Share only what is needed.** Sensitive contact and room information is visible only to appropriate roles.
7. **Make automation reviewable.** Draft and queue communications; clearly show recipients and content before sending.

## Success measures

Measure outcomes rather than feature count:

- Time to find a guest, assignment, task owner, or next action.
- Percentage of room requests with a current explicit status.
- Number of unresolved room conflicts and unassigned guests close to the event.
- Percentage of critical tasks with one accountable owner and due date.
- Number of duplicate or contradictory guest records.
- Failed or delayed updates and time to detect them.
- User-reported confidence that the displayed state is current.
- Accessibility and usability task completion by users with varied technical comfort.

Baseline and target values must be set with the actual planning team after a pilot.

## Scope boundary

NuptialOS coordinates work. It is not inherently a hotel reservation system, payment processor, mass messaging provider, or emergency service. Integrations can be considered later, but the app must clearly distinguish its own records from confirmations made by external providers.
