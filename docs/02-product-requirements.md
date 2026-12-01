# 2. Product requirements

## Release intent

The first release should be useful to a real planning team without requiring every possible integration. Prioritize reliable shared records, guest and room workflows, task ownership, and a simple attention dashboard.

## MVP functional requirements

### Workspace and access

- A workspace represents one wedding planning effort and contains multiple events.
- Invite team members and assign roles with least-privilege access.
- Show the current workspace and event context persistently.
- Record who created or changed important records and when.

### Guest directory

- Create, edit, search, filter, and archive guest records.
- Support household/group relationships while preserving individual guest identity.
- Store contact details, preferred contact method, RSVP by event, arrival/departure, and accommodation need.
- Capture dietary, accessibility, or care notes only when needed and apply restricted visibility.
- Detect likely duplicates and offer a safe merge flow that preserves history.

### Events and schedule

- Define event name, date/time, venue, timezone, address, and audience.
- Maintain a chronological schedule with owner, location, setup requirements, and status.
- Display local time and timezone clearly when coordinating travel.
- Handle schedule changes with an explicit update and affected audience list.

### Tasks

- Create tasks with title, description, owner, due date, priority, event, and status.
- Support dependencies and reminders without creating duplicate notifications.
- Make overdue, blocked, and unassigned work visible.
- Allow quick completion, reassignment, and comments/history.

### Accommodation

- Define properties, room types, room inventory or contracted block quantities, dates, rates, and key hotel deadlines.
- Track guest accommodation requests separately from actual assignments and external booking confirmation.
- Assign one guest group to a room allocation with capacity and date validation.
- Flag over-capacity, overlapping, out-of-block, duplicate, and unassigned situations.
- Produce an approved hotel handoff list and an arrival/departure view.
- Track confirmation reference and confirmation source without treating a local assignment as a booking.

### Communication follow-up

- Maintain a call/message queue with purpose, owner, due date, outcome, and next follow-up.
- Provide editable message templates populated from current approved data.
- Show the recipient set and final content before sending through a configured provider.
- Record delivery result and follow-up state where provider integration exists.
- The MVP may copy/export drafts and log manual calls; automatic sending is an optional later capability.

### Vendors and budget (after core MVP or as a small extension)

- Store vendor contact, service, quote, agreement status, due dates, payment schedule, and linked files.
- Distinguish planned, due, paid, and disputed amounts.
- Restrict financial data to authorized roles.

## Non-functional requirements

- A change must not silently disappear; show saving, saved, and failure states.
- Shared updates should appear promptly and be ordered so older data cannot overwrite newer data invisibly.
- Common mobile workflows should work on narrow screens and touch input.
- Critical views should have readable contrast, keyboard access, labels, and screen-reader semantics.
- Provide useful behavior on unreliable networks, including clear stale/offline indicators.
- Keep an auditable history for consequential edits and support recovery from accidental changes.
- Export key operational records in a human-readable format.
- Backups and restore procedures must be defined before real event data is relied upon.

## Explicitly out of initial scope

- Automatically booking rooms with arbitrary hotel systems.
- Automatically calling guests.
- AI making unreviewed changes to guest assignments or sending messages.
- Replacing accounting, hotel property-management, or emergency-response software.
- Public guest-facing access to internal notes and all planning records.

## MVP acceptance criteria

1. A coordinator can find a guest and see current RSVP, accommodation need, assignment status, and allowed follow-up in one place.
2. A room assignment updates guest, room, property, and attention views from the same record.
3. Conflicting assignments are blocked or clearly surfaced before they are treated as valid.
4. The UI distinguishes an internal assignment from a hotel-confirmed reservation.
5. Two authorized users can edit shared information and see saved/current state; conflicts do not silently discard either user’s changes.
6. A user can undo a reversible accidental change or restore the previous value through history.
7. Users without the relevant permission cannot access sensitive guest notes or rooming data.
8. A new user can complete core lookup and assignment tasks without training documentation.
