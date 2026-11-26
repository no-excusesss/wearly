# Wearly feature rollout

## What is implemented

- Private backend sessions: opaque, hashed database tokens, HttpOnly/SameSite cookies, production Secure cookies, account ownership checks, password change, expiring single-use recovery tokens and origin checks. Authentication is rate-limited per server process.
- Versioned cloud library sync for wardrobe, saved looks, wear events, feedback, plans, trips and reminders. A stale revision is rejected, not silently overwritten. Conflict UI offers a local export followed by explicit cloud-copy loading.
- Per-account IndexedDB libraries with an older localStorage migration/fallback. Sign-out removes the active account view, not its recoverable offline library. Browser storage is not encrypted.
- Backend-only new account registration in development and production. Network failures, timeouts and server errors show a retry/sign-in message; signup never creates a local account, even with `NEXT_PUBLIC_DEMO_MODE`. Existing legacy local accounts remain accessible for migration in development (or when explicitly enabled with that flag). The flag does not enable local signup.
- If an email is already registered, Profile offers a separate backend-password sign-in and explicit merge action. Both local and backend passwords are verified. Migration offers a gender selector defaulted to the local choice and saves it to the backend instead of reverting to an old backend gender. Other backend profile details and reminder settings are preserved; identical records are deduplicated and conflicting IDs get stable local namespaces with outfit/history/planning references remapped. Revision and account-ID guards reject concurrent changes or a switched session. The original local library remains recoverable, and migrated-account sign-in no longer prefers its old local password record. Export a backup before migrating. `npm run test:migration` verifies this flow against the isolated test API on port 4100, not real PostgreSQL.
- Signup requires an explicit gender choice. Gender is editable under Profile → Edit personal details and in the profile gender controls, saved to the backend and recoverable offline pending sync. The same filtering covers default wardrobe items, suggestions/swaps, saved looks, wear history, insights, plans and notifications. All studio occasion characters follow the account gender; personally uploaded pieces are retained. Hidden default items and past looks are not deleted, so switching back restores them.
- Profile and migration gender dropdowns share an accessible custom picker with portrait previews, selected states, keyboard navigation/typeahead and mobile-safe inline menus. Profile save feedback distinguishes saving, backend confirmation and a recoverable pending/offline state with Retry. Profile sync sends only edited fields; legacy device-only photo paths are omitted from unrelated updates and preserved on the backend. Unsupported legacy photos render initials until replaced with a fresh upload. Existing boolean-only pending profile caches recover without resending unsupported photo paths.
- Preference and feedback-based ranking, hard gym constraints, complete-outfit validation, compatible optional jackets/bags/accessories, unavailable-item exclusion, locks and single-piece swaps, and less-worn-piece ranking.
- An actual wardrobe outfit board. The cutout character is labelled **occasion inspiration**, not a virtual try-on or a fit prediction.
- Result-card swaps open a searchable, category-specific wardrobe dropdown. A local rules-based review checks the exact combination (occasion/custom brief, colour balance, formality, availability and weather), offers a suitable alternative when available, and waits for explicit confirmation. Users can override style advice, but unavailable items cannot be applied. Confirmed swaps create a new look, preserving saved looks, scheduled plans and past wear events.
- Bulk photo review, resizing, filename-based name/category/style suggestions, pixel-based colour estimation, duplicate warnings, and opt-in edge-based removal of simple light backgrounds. Every metadata suggestion is editable before adding.
- Editable availability, fit, material, warmth, purchase price and currency. Care statuses exclude items from new recommendations. Repeat wears create individual, immutable history events.
- Opt-in current Open-Meteo weather via city lookup or browser location permission, with an indoor/air-conditioned override. It is current weather, not a future event forecast.
- Date/time outfit scheduling, date filter, ICS export, trips, a reusable capsule starter, deduplicated packing checklists and text downloads. Capsule starters reuse one suitable outfit; additional studio looks can be scheduled for other occasions.
- Insights calculated from real wear events: category rotation, most-worn pieces, neglected pieces, laundry count and per-item cost per wear. Currencies are kept separate.
- Working profile details, password, reminder, privacy/backup and help panels; upcoming-plan notifications; while-open daily outfit reminders.
- Installable app manifest and production service worker caching public pages/assets for previously visited offline routes. Authenticated API responses are never cached. Reconnecting retries pending cloud changes.

## Start the existing backend

The frontend uses the adjacent `wearly-backend`; a second backend is not required.

1. Start the PostgreSQL instance referenced by `wearly-backend/.env`.
2. Run `npm run db:setup` in `wearly-backend`. The migration adds `sessions`, `password_resets` and `app_states` without dropping the existing tables.
3. Set `WEB_ORIGIN` to the exact frontend origin (the local preview is usually `http://localhost:3001`).
4. Run `npm run dev` in `wearly-backend`; verify `/api/health` on port 4000.
5. Run the frontend with `npm run dev -- -p 3001`. `BACKEND_URL` defaults to `http://localhost:4000`; the same-origin `/api/backend` proxy keeps browser cookies first-party.

The web library is stored in `app_states`, because defaults use string IDs and the library includes planning and feedback. Older mobile relational wardrobe/outfit endpoints remain protected but are **not automatically mirrored into that web aggregate**. Mobile clients must implement the new cookie session or another explicitly designed mobile authentication flow.

## Production requirements and limits

- Set `NODE_ENV=production`, serve the app over HTTPS, set the exact `WEB_ORIGIN`, and configure `BACKEND_URL` before the Next build. Do not enable the demo flag. `npm start` in the backend points to `dist/src/server.js` after building.
- Password recovery needs a trusted email-delivery webhook configured with `MAIL_DELIVERY_URL` and `MAIL_DELIVERY_SECRET`. Production never exposes reset links in responses. Development exposes a test link only for a known account.
- Run only behind a correctly configured proxy. For multiple instances, use a shared rate limiter. Schedule removal of expired session/reset records. Use database backups, monitored HTTPS hosting and appropriate secret management.
- Photos are currently embedded in the account library. IndexedDB avoids the small localStorage quota, but each cloud library is capped at 8 MB. Bulk uploads are resized to 640px. Large wardrobes should move photos into private object storage with signed URLs before scaling; that needs your chosen storage provider and credentials.
- The stylist is an explainable rule/ranking engine, not a new vision model. Complex-background AI segmentation, photo-based garment classification, photoreal virtual try-on, external-calendar account sync and background push delivery are **not enabled**. They need separately selected services, privacy decisions and credentials. Current upload heuristics and manual review are clearly labelled.
- Reminders work while the app is open. ICS export can be imported into a calendar, but Wearly does not silently connect to Google/Outlook or send emails/push notifications.
- Current weather is fetched directly from Open-Meteo. Check the provider’s terms for commercial production usage and configure an appropriate paid endpoint/attribution if required.
- Offline access is designed for a trusted personal device. Signing out hides the account; its cached library is recoverable on that browser. Export before clearing browser data. A failed cloud logout is retried on the next launch before session restoration.

## Verification

With the isolated browser-test API running on port 4100, `npm run test:signup` verifies backend-only registration across network failures, server errors, timeouts, duplicate emails and rate limits, plus successful retry after recovery. It does not create real PostgreSQL accounts.

`npm run test:gender` checks explicit signup choice, all 30 gender/occasion character combinations, backend profile editing, cross-device gender restoration, filtering across wardrobe/styling/saved/history/planner/notifications/insights, and preservation of personal uploads. Use a fresh isolated test API between long browser suites so test navigation does not exhaust its authentication rate limits.

`npm run test:profile-ui` verifies the gender picker on desktop and mobile, keyboard controls, accurate pending/confirmed save feedback, partial profile patches and recovery from a legacy mobile-photo reference against the isolated test API.

Frontend: `npm run typecheck`, `npm run build`, `npm run test:stylist`, `npm run test:swap`, `npm run test:features`, plus existing manual-add/history/sneaker/edit suites. The swap suite checks category filtering, good/bad-match reviews, explicit overrides, unavailable items, save/wear history preservation, keyboard interaction and desktop/mobile layout. Browser checks default to localhost:3001 (`TEST_BASE_URL` overrides it; the older manual-add script defaults to 3100). `npm run test:offline` uses a production preview on 3100 and the isolated API on 4100.

Backend: `npm run typecheck`, `npm run build`, `npm run test:security`. Security tests use an isolated SQL emulator, never production fallback storage. To test two browser devices, start `node --import tsx scripts/browser-test-server.ts` in the backend and run `npm run test:cloud` in the frontend. Run `npm run test:upgrade` to verify local-account migration. The emulator is explicitly test-only, listens on 127.0.0.1:4100, and must be stopped afterward. Live PostgreSQL verification is separate and cannot pass while that database is unavailable.
