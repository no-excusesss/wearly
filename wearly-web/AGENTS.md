<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Wearly UI expectations

The user explicitly requests polished, consistent UI for every future feature. Use the Wearly ink-navy/coral/ice-blue palette in app/design.css (updated by the user-authorized redesign), clear hierarchy, balanced spacing, readable text, and the user-requested compact control scale in app/controls.css: desktop buttons/fields 36px, primary actions 40px, chips/icons 32px; mobile buttons/fields 40px and chips/icons 36px. Reuse styled, accessible controls such as GenderPicker and OccasionPicker instead of introducing inconsistent default dropdowns. Support keyboard navigation, visible focus and mobile layouts. Save feedback must distinguish pending/offline state from confirmed backend success; never style an unconfirmed save as completed.
