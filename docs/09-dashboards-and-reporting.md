# 9. Dashboards and reporting

## “Needs attention” logic

Show a card only when there is a concrete next action or risk. Each card includes the issue, affected record, owner, due/impact date, and direct resolution action.

Examples:

- Guest has no room and arrival is soon.
- Hotel confirmation is pending past its deadline.
- Room allocation is over capacity.
- Task is overdue or has no owner.
- Message delivery failed or recipient response is outstanding.
- Schedule item has a conflict or missing location.
- A shared record changed while another user was editing it.
- Data is stale or offline edits have not synced.

## Role-aware views

- Planning lead: project health, blockers, deadlines, staffing, and unresolved decisions.
- Room coordinator: unassigned guests, inventory, booking confirmations, and arrivals.
- Guest coordinator: follow-up queue and guest-specific unresolved items.
- Day-of coordinator: current run sheet, arrivals, issue queue, and contacts.

## Reporting and exports

Provide filtered exports for guest lists, rooming lists, arrival/departure lists, tasks, vendor balances, and schedules. Exports should include a generated timestamp, filters, and a warning if data was stale. Require permission checks and exclude restricted fields by default.

## Dashboard quality rules

- Do not count archived or cancelled records as active work unless requested.
- Distinguish unknown from zero and not applicable.
- Avoid vanity completion percentages that hide blockers.
- Let users drill into the exact records behind a count.
- Show data freshness and the logic behind high-priority warnings.
