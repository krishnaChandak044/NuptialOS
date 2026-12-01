# 10. Security and privacy

## Principles

Guest records include personal information and may include sensitive travel, accessibility, dietary, or family details. Collect only what is necessary, restrict access, and make sharing intentional.

## Access control

- Enforce authorization on every server-side read and write.
- Use roles plus scoped permissions for guest contact details, sensitive notes, room data, finances, and exports.
- Default new members to the least privilege needed.
- Revoke access promptly when a member leaves the coordination team.
- Audit access to particularly sensitive records where feasible.

## Data minimization

- Do not collect identity documents, payment card data, or medical details unless there is a justified workflow and appropriate protections.
- Prefer a minimal requirement flag (for example, “accessible room needed”) over detailed personal explanation.
- Keep internal notes out of hotel exports and guest messages unless specifically selected and reviewed.
- Keep analytics free of message bodies, phone numbers, and sensitive note values.

## Account and session safeguards

- Use secure authentication and session expiry appropriate to the application.
- Protect sensitive actions with reauthentication when appropriate.
- Avoid exposing private data in URLs, browser titles, notifications, or shared device previews.
- Provide a clear sign-out path, especially on shared devices.

## Storage and transport

Use encrypted transport and managed encrypted storage. Secrets and provider credentials belong in a secure secret store, not source code or client bundles. Define backup encryption and restoration access.

## Retention and deletion

Set a retention policy with the family before launch. After the event and reconciliation period, allow export and deletion or anonymization of unnecessary personal data. Explain how backups age out and how legal/financial records differ from guest logistics data.

## Incident response

Document a contact and process for lost devices, accidental exports, unauthorized access, or wrong-recipient messages. Provide a way to revoke sessions and access quickly. Keep a minimal incident log.

## Compliance note

Applicable privacy and communications requirements depend on the deployment location and provider. Confirm them before collecting real guest data or enabling bulk messaging.
