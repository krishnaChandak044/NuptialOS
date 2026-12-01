# 14. PWA and platform delivery

## Product decision

Build NuptialOS as a **private, responsive, installable Progressive Web App (PWA)**. Host one secure application and shared database. Family members receive an invitation and a link, sign in, and can add the app to their phone’s Home Screen. A public Play Store or Apple App Store listing is not required.

This gives the family one app to maintain and one shared source of truth across iPhone, Android, tablets, and computers. Installation adds a convenient app-like entry point; it does not create a separate copy of the wedding data on each phone.

## Will it work on both iOS and Android?

**Yes, the same PWA can work on both**, provided the application is designed and tested for their browsers and installed-app behavior. The web link can also be used without installation. “Works on both” does not mean every operating-system feature behaves identically, so the app should provide feature detection and clear instructions.

### iPhone and iPad

- Users open the secure link and can add it to the Home Screen from the browser’s share/menu flow.
- On current iOS/iPadOS versions, an installed Home Screen web app can launch in a standalone, app-like window when the manifest is configured appropriately.
- iOS 16.4 or later supports web push notifications for Home Screen web apps. The user must opt in, and notifications should be treated as an enhancement rather than the only way to deliver urgent information.
- Older iOS versions may offer a less complete installation or feature experience. Keep the web version usable and explain the supported minimum version in the eventual invite guide.
- Test actual iPhones and iPads; desktop browser simulation does not capture all touch, keyboard, storage, and notification behavior.

### Android phones and tablets

- Users open the secure link in a supported browser, commonly Chrome, and choose the browser’s install or Add to Home Screen option.
- Depending on the browser/device combination, installation may create a more integrated app entry or a Home Screen shortcut. The app itself remains the same hosted PWA.
- Web push is available in supported browser/device combinations with user permission and server configuration.
- Test common Android devices and browsers used by the family; manufacturers and browser versions can differ.

### Desktop

The same website remains usable on desktop and may be installable as a desktop PWA in supporting browsers. Desktop installation is optional; it does not change the shared account or data.

## Installation experience

1. Coordinator creates the workspace and invites family members by email or another agreed channel.
2. Each person opens the official HTTPS link and signs in.
3. The app detects device/browser capabilities and displays short, platform-specific install instructions.
4. The user chooses to install/add to Home Screen, then launches the app icon and signs in.
5. The app confirms the current workspace and sync state.

The app should never require installation to view the secure web experience. Keep a simple “Open in browser” path for people who do not want to install it.

## Private access model

- Use an unlisted, HTTPS-hosted URL, but do not treat an obscure URL as security.
- Require authentication and invitation to the correct workspace.
- Do not expose guest records through public pages or search engines.
- Make invites revocable, limit link validity where practical, and allow coordinators to remove access.
- Provide a clear sign-out path for shared devices.
- Configure production hosting, backups, and a custom domain before importing real guest details.

## PWA implementation requirements

- Web app manifest with app name, short name, icons (including maskable icon), theme/background colors, and `display: standalone` or a tested equivalent.
- Apple Home Screen metadata and touch icons where needed for a polished iOS install.
- HTTPS everywhere; secure authentication and server-side authorization.
- Service worker for carefully scoped caching and app shell support.
- Responsive, touch-friendly screens and safe-area handling for modern phones.
- Version/update behavior that tells the user when a new version is ready without interrupting an active edit.
- Capability detection for installation, notifications, sharing, and offline behavior.
- Clear state labels for online, offline, saved, pending sync, and stale data.

## Offline expectations

A PWA can cache selected resources, but offline access must be designed deliberately. For NuptialOS:

- Make the app shell and selected operational information available where feasible.
- Show the timestamp of cached information and an obvious offline banner.
- Allow safe draft changes to queue visibly for later sync only if conflict resolution is implemented.
- Do not label a room change, hotel confirmation, message send, or other high-impact action as complete until the server confirms it.
- Include a printable day-of run sheet as a fallback.

## Notifications

Push notifications can remind invited coordinators about assigned tasks or important changes on supported platforms, subject to browser/OS support and explicit user permission. The app should:

- Ask permission only after the user understands the benefit and takes an action to enable it.
- Keep in-app attention lists and email/manual workflows available if push is unavailable or declined.
- Avoid placing sensitive guest or room details in lock-screen notification text.
- Send visible notifications immediately when triggered; do not rely on silent background pushes.
- Offer granular notification preferences and easy opt-out.

Do not make push notification delivery the sole guarantee for a time-critical wedding task.

## Practical limitations

- A PWA still needs a reachable web host, domain, authentication, database, backups, and ongoing maintenance.
- Home Screen installation steps and the degree of OS integration vary by platform, browser, and version.
- Background execution, notification permissions, storage, and offline behavior are more constrained or less uniform than in native applications.
- Users need internet access for current shared data and server-confirmed updates.
- The team should test on real iPhones and Android devices before relying on it during the wedding.

## Acceptance criteria

1. The same account can sign in on iOS, Android, and desktop and see the same current data.
2. Install instructions adapt to platform and do not block browser use.
3. An installed app opens in a clear app-like layout with usable navigation and no clipped content.
4. Users can tell whether data is saved, syncing, stale, or offline.
5. Permission and notification prompts are optional and contextual.
6. A team member can be invited and later removed without changing other members’ records.
7. Core guest lookup, room status, and task review workflows work on actual target phones.

## Platform references

- Apple documents web push for Home Screen web apps on iOS 16.4 and later: [Apple Developer: Sending web push notifications in web apps and browsers](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).
- MDN describes PWA installation flows and browser/platform variation: [MDN: Installing and uninstalling web apps](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing).
- MDN describes platform install behavior and installability differences: [MDN: Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
