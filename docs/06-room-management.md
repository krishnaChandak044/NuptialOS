# 6. Room management

## Purpose

Coordinate accommodation requests, hotel capacity, guest allocations, booking confirmations, and arrivals. Keep internal planning decisions separate from the hotel’s actual reservation record.

## Main concepts

- **Accommodation request:** who needs a stay, dates, party size, and requirements.
- **Property:** hotel or lodging location, contact, policies, and deadlines.
- **Room block/allocation:** capacity reserved or made available by the property for dates and room types.
- **Assignment:** the planner’s decision to place a guest/group into an allocation.
- **Hotel confirmation:** evidence from the hotel that the reservation exists.
- **Stay status:** expected arrival, checked in, checked out, or other operational state.

These concepts should not be collapsed into one status or one spreadsheet cell.

## Setup workflow

1. Create the property and add hotel contact details, address, check-in/out rules, cancellation terms, and booking deadline.
2. Enter room types, occupancy limits, accessible options, rates, and included amenities.
3. Record room block quantities and the exact date range; note release dates and confirmation method.
4. Add accommodation requests from guest or household records.
5. Review unassigned requests by arrival date, party size, and requirements.
6. Assign compatible room allocations and record whether the hotel has been asked to reserve them.
7. Record confirmation evidence and reference number when received.
8. Generate hotel handoff and arrival/departure lists from current assignments.

## Assignment interface

Show an inventory summary by property, dates, and room type with counts for total, assigned, pending confirmation, and available. A guest request should show date range, party size, preference/requirement distinctions, and assignment status.

When selecting a room option, display:

- Property and room type.
- Stay dates and date coverage.
- Occupancy and remaining capacity.
- Rate/terms if the user has permission.
- Booking evidence status.
- Any mismatch or warning with a plain explanation.

## Validation rules

- Capacity: assigned party size cannot exceed configured occupancy without an explicit reviewed exception.
- Dates: assignment dates must fit the inventory/block date range or be marked as an exception requiring confirmation.
- Availability: prevent assignments that exceed room block quantity for overlapping dates.
- Duplicate stay: flag overlapping assignments for the same guest.
- Requirements: warn when accessibility or other required feature is not supported by the selected room.
- Household nuance: allow a household to be split across rooms where needed and record who is in each room.
- Confirmation: a planner-created assignment must not display as hotel-confirmed absent evidence.

## Recommended statuses

Use separate fields or badges for three dimensions:

| Dimension | Example states |
|---|---|
| Planning assignment | Needs room, option suggested, assigned, released |
| Hotel booking | Not requested, request sent, hotel confirmed, declined, unknown |
| Stay progress | Expected, checked in, checked out, no-show |

The default guest summary can show a compact combined sentence, such as “Room assigned · hotel confirmation pending.”

## Useful views

- **Unassigned requests:** prioritize arrival date and urgency.
- **Room inventory:** property × dates × room type with capacity states.
- **Guest rooming list:** guest/group, dates, room, booking status, owner.
- **Hotel handoff:** only fields the hotel needs; preview and export before sharing.
- **Arrivals and departures:** daily expected guests and contact owner.
- **Exceptions:** over-capacity, date mismatch, missing confirmation, duplicate stay, unfulfilled requirement.

## Change handling

Changing dates or occupants after a hotel request has been sent should create a visible change requiring re-confirmation. Preserve prior values and the hotel’s previous reference. Releasing an assignment should update available counts and flag any external cancellation the team still needs to request.

## Hotel handoff

Allow the coordinator to choose guests and fields, preview the exact file or message, and record when and to whom it was sent. Exclude internal notes, sensitive needs, and unrelated guest data by default. Provide a confirmation reconciliation step when the hotel returns its list.

## Day-of check-in

The arrival view should work on a phone, support fast search, display only permitted data, and allow a coordinator to mark arrival or add a concise issue note. Sync status must remain visible if connectivity is weak.
