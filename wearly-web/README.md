# Wearly Web

Responsive Next.js version of the Wearly wardrobe styling app.

## Run locally

To start the real backend and web app together, keep PostgreSQL running and use:

```powershell
npm run dev:full -- --port 3201
```

This reuses a healthy Wearly API or starts the adjacent backend before launching Next.js. It does not create demo accounts or replace PostgreSQL. For an already-running backend, ensure `WEB_ORIGIN` allows the selected web origin. Stop the combined command with Ctrl+C. The existing `npm run dev` command still starts only the frontend.

Signup requires the API on port 4000 (or the configured `BACKEND_URL`); a frontend proxy error alone does not indicate that an account was created. If signup fails, first verify `/api/backend/health` from the web origin.

## New Energy interface

The product uses ink navy, coral, ice blue, and white. Shared tokens live in `app/design.css`. The studio defaults to real wardrobe pieces, with a lazy, demand-rendered WebGL sculpture behind the HTML outfit cards. The Depth control, reduced-motion support, and static fallback keep styling usable without animation or WebGL. Character photos remain labelled occasion inspiration.

Mobile navigation includes Planner and a More dialog for History, Insights, and Profile. Generated and saved looks can open the planner with the chosen outfit preselected. Desktop sign-in/signup occupy one viewport: the left artwork stays stationary, and only overflowing form content scrolls.

`npm run test:redesign` checks routes, responsive layouts, keyboard navigation, reduced motion, and graphics/image fallbacks. `npm run test:auth-layout` checks authentication panel scrolling at multiple viewport sizes. Both default to port 3201; set `TEST_BASE_URL` to override. `node scripts/auth-layout-check.mjs --live-api` additionally creates a uniquely named temporary test account against the real configured database, verifies signup/sign-in, and removes that test account afterward.

## Frontend-only development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If port 3000 is busy, Next.js will offer the next available port.

New accounts require the PostgreSQL-backed Wearly API in development as well as production. Signup never creates a local account when the API is unavailable. Existing browser libraries remain recoverable for migration. See [backend setup](docs/features-and-deployment.md#start-the-existing-backend).

## Available routes

- `/` — interactive styling studio
- `/wardrobe` — searchable wardrobe with image upload and item management
- `/history` — your worn looks, date-range and occasion filters, and totals for the selected history
- `/saved` — saved outfit collection
- `/profile` — style preferences and account settings
- `/planner` — outfit calendar, trips, reusable capsule starters and packing lists
- `/insights` — wear-based rotation, rediscovery and cost per wear
- `/forgot-password` and `/reset-password` — backend account recovery
- `/signin` — email and password sign-in
- `/signup` — account creation with gender-aware style model selection

The browser uses the same-origin `/api/backend` proxy. Set `BACKEND_URL` before building if the adjacent API is not running at `http://localhost:4000`.

```env
BACKEND_URL=http://localhost:4000
```

Authentication and the full library sync use the adjacent Express/PostgreSQL backend. Development can use clearly labelled local demo accounts when it is unavailable; this fallback is disabled in production. Run `npm run db:setup` in `wearly-backend` to add the session, recovery and versioned-library tables. Existing local users can move their account and wardrobe from Profile → Connect backend.

See [feature and deployment notes](docs/features-and-deployment.md) for the implemented features, service requirements, offline behaviour and test commands. Complex-background segmentation and virtual try-on are not enabled; current uploads use clearly labelled local heuristics and manual review.

The selected gender profile controls the character set used across all occasion images. It can be changed later under Profile & Preferences.

## Test wardrobe

New accounts start with an empty wardrobe. The persistent **Import sample wardrobe** option on My Wardrobe lets users opt into product-only test items whenever they choose, alongside adding or bulk uploading their own clothes. Repeated imports add only missing catalogue IDs and preserve existing edits. The sample catalogue contains 58 items:

- 7 tops: 3 round-neck T-shirts and 4 polo shirts
- 9 bottoms
- 9 dresses
- 15 pairs of shoes, including six Jordan and Nike sneaker options
- 9 jackets and coats
- 9 accessories

Restoring or migrating existing libraries preserves their clothes and never automatically adds sample items or missing sneakers. Existing sample wardrobes remain available.

Built-in samples use explicit audiences. Feminine profiles exclude men's sample shirts, trousers, tailoring and footwear; masculine profiles exclude feminine dresses, heels and other feminine-only samples. Explicitly shared sneakers and accessories remain available to both. Mixed profiles see the full catalogue. Corrected catalogue audiences apply to old imports as well. Personal uploads are always visible regardless of profile.

Use each wardrobe card's options button and **Edit item** to change its name, category, colour, style, season, care/fit/purchase details or photo. Existing photos and sprite crops are retained unless a replacement is uploaded. Changes retain the item ID and update matching items in saved looks; new wear events preserve the actual outfit snapshot. The two regenerated Jordan images have a one-time colour correction that does not overwrite subsequent edits.

Profile photos are validated and resized before storage. The same avatar component is used in page headers, the sidebar, the profile hero and mobile navigation. Locally stored accounts retain profile updates when signing out and back in.

The responsive sidebar uses the vector Wearly monogram in `public/brand/wearly-mark.svg`; the standalone logo is `public/brand/wearly-logo.svg`. Both are SVG assets with no raster-image dependency.

Run `npm run test:wardrobe-edit` against the local preview on port 3001 for browser coverage of editing, validation, colour corrections, avatar propagation, persistence and mobile layouts.

Selecting **Custom** in the Styling Studio requires an occasion name and a short description such as venue, time, weather, or dress code. Those details are included in the generated styling brief and saved with the resulting outfit.

To run the real-browser manual-add regression check against a production server on port 3100:

```powershell
npm run build
node node_modules/next/dist/bin/next start -p 3100
npm run test:manual-add
```

`npm run test:samples` checks opt-in imports and migration safety. `npm run test:layout-refinement` checks stable wardrobe hover, independent studio scrolling, normal-zoom sizing and mobile layouts.

Compact controls are shared globally in `app/controls.css`: desktop buttons and fields are 36px, primary actions 40px, chips and icon controls 32px. Mobile fields/buttons are 40px, chips/icons 36px. Two-line pickers use 44px to fit their secondary labels. `npm run test:compact` audits pages, authentication forms and dialogs at desktop/mobile widths.

See [hosting Wearly](docs/hosting.md) for deploying both folders from one repository using Vercel, Render and PostgreSQL.

The public homepage is `/`. The authenticated styling workspace is `/studio`; signup and signin redirect there. Existing wardrobe item and rediscovery links target the studio. `npm run test:landing` checks public access, the six sample preview combinations, keyboard FAQs, small screens, guest protection and member navigation. The public preview never imports sample items into an account.
