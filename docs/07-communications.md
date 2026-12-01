# 7. Communications and follow-up

## Purpose

Help the team make the right call or send the right update at the right time, without sending incorrect or unapproved information.

## Communication record

Each activity should include guest/recipient, channel, purpose, owner, due date, status, outcome, next action, and timestamps. Store the minimum message content needed for operational context. Avoid turning a call log into an unrestricted store of personal conversation.

## Call workflow

1. Build a call queue by purpose and due date.
2. Open a guest’s permitted contact details and relevant context.
3. Place the call using the coordinator’s normal method.
4. Log outcome: reached, voicemail, no answer, wrong number, declined, or other.
5. Create a follow-up task if needed.

The app should not claim a call was placed unless the user logs it or a supported telephony integration confirms it.

## Message workflow

1. Select a template and a clearly defined recipient segment.
2. Populate approved fields from current canonical data.
3. Preview recipient count, excluded recipients, and rendered content.
4. Require a human review before send, especially for bulk messages or schedule/room changes.
5. Send through an explicitly configured provider or export/copy the draft.
6. Record provider result and follow-up; handle unknown send outcomes safely to avoid duplicates.

## Templates

Maintain versioned templates for RSVP reminders, travel details, room information, event schedule, and last-minute changes. Use clear placeholders and fail validation if a required value is missing. Keep language editable and localized where needed.

## Consent and delivery safeguards

- Respect preferred channel and applicable consent/opt-out preferences.
- Show whether a recipient is excluded and why.
- Use rate limits and batching for provider sends.
- Confirm sensitive or mass changes with a final review screen.
- Keep the sender identity clear.
- Log sends and delivery failures without exposing message contents broadly.

## Future automation

Reminders can be generated automatically from due dates, but should initially enter a review queue. Auto-send should only be enabled for approved templates, verified recipient rules, and a reliable integration with duplicate-send protection.
