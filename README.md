# Wearly

A personal wardrobe and outfit styling app.

- `wearly-web`: Next.js frontend, styling studio, wardrobe, outfit planning and preferences.
- `wearly-backend`: Express API, PostgreSQL storage and authenticated sessions.

Keep both folders in this repository and deploy them as separate services.

## Hosting

- Vercel root directory: `wearly-web`
- Render Web Service root directory: `wearly-backend`
- PostgreSQL: Prisma Postgres or Render Postgres

See [the hosting guide](wearly-web/docs/hosting.md) for build/start commands and environment variables, including Prisma's pooled and direct connections.

Use the production environment examples in each app as templates. Configure real secrets in your hosting dashboard; do not commit database URLs or credentials.

## Local development

Install each app's dependencies with `npm ci`. Configure the backend using `wearly-backend/.env.example`, then run `npm run db:setup` in the backend. In `wearly-web`, run `npm run dev:full -- --port 3201` to start the frontend and API together.

The frontend defaults to forwarding API calls to localhost:4000. See each app's README for more details.
