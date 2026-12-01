# 4. Domain model

## Modeling rules

- All records belong to a workspace and are scoped by permissions.
- Use stable IDs; names and phone numbers are not identifiers.
- Keep event attendance, accommodation request, room assignment, and hotel confirmation as related but distinct facts.
- Store dates/times with timezone context. Use date-only values for stay dates when no time is intended.
- Soft archive operational records where history matters; do not erase audit evidence through ordinary UI actions.

## Core entities

### Workspace

The wedding planning container. Fields: `id`, `name`, `timezone`, `created_at`, `updated_at`, `archived_at`.

### Membership and role

Connects a user to a workspace and role. Fields: `workspace_id`, `user_id`, `role`, scoped permissions, invitation status, created/updated timestamps.

### Event

An occasion within the wedding plan. Fields: `id`, `workspace_id`, `name`, `start_at`, `end_at`, `timezone`, `venue_id`, address, status, audience notes.

### Guest

An individual person. Fields: `id`, `workspace_id`, display name, optional preferred name, contact channels, preferred channel, locale, access-restricted notes, archived state.

### Household / GuestGroup

Groups people for invitations or travel planning. Membership is explicit and can change over time. Do not assume all household members share RSVP, room, or contact preferences.

### RSVP

One guest’s response for one event. Fields: `guest_id`, `event_id`, response state, party details if applicable, response source, updated by/at.

### AccommodationRequest

A need or preference, independent from fulfillment. Fields: guest/group, requested property/area, party size, arrival/departure dates, accessibility/cot needs, status, owner, notes with restricted access.

### Property and RoomType

Hotel/property contact and inventory definitions. A room type describes capacity and amenities; a room block or inventory allocation describes quantities available for a date range.

### RoomAllocation

The planner’s allocation of capacity or a specific room. Fields: property, room type or room identifier, dates, capacity, rate/terms where permitted, block reference, status.

### RoomAssignment

Links one guest group/request to a room allocation over dates. Fields: guests, allocation, dates, status, assigned_by/at, confirmation reference, source, notes.

### Vendor, Task, CommunicationActivity, ScheduleItem, Attachment, AuditEvent

Each is workspace-scoped and linked to relevant entities. Tasks have an owner and lifecycle. Communication activities capture a call or message attempt and outcome. Schedule items include time zone and owner. Audit events record consequential changes without copying secret content unnecessarily.

## Key relationships

- Workspace 1—many Events, Guests, Memberships, Properties, Vendors, Tasks.
- Guest many—many Events through RSVP.
- Guest many—many GuestGroups over time, with explicit membership dates if history is needed.
- AccommodationRequest may exist without an assignment.
- RoomAssignment must reference an allocation and may include multiple guests when they share a room.
- CommunicationActivity can link to guests, tasks, events, and an owner.
- AuditEvent references an entity type and entity ID and records actor, timestamp, operation, and a safe change summary.

## Lifecycle states

### Task

`not_started` → `in_progress` → `done`; side states: `blocked`, `cancelled`. Reopening should preserve history.

### Accommodation request

`needs_review` → `options_proposed` → `accepted` → `fulfilled`; terminal or side states: `not_needed`, `cancelled`.

### Room assignment / booking evidence

Keep separate dimensions where possible:

- Assignment: `draft`, `assigned`, `released`, `cancelled`.
- External booking: `not_submitted`, `submitted`, `hotel_confirmed`, `hotel_declined`, `changed`, `unknown`.
- Stay progress: `expected`, `checked_in`, `checked_out`, `no_show`.

This prevents a single ambiguous status from implying several different facts.

### Communication follow-up

`draft`, `ready`, `sent_or_called`, `delivery_failed`, `response_received`, `follow_up_due`, `closed`.

## Data integrity rules

- A guest cannot have two overlapping active room assignments unless an explicit supported scenario permits it.
- Assignment dates must fit the allocation dates or trigger an explicit exception.
- Capacity warnings must account for the guest count, not only the number of assignment records.
- Preserve prior assignments in change history.
- Normalize contact data carefully but retain the user-entered display form.
- Deleting or merging records must preserve links and audit history.
