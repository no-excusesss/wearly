# Hosting Wearly

Keep both folders in one Git repository. Deploy them as separate services; you do not need to move or split the source code.

| Component | Host | Root directory |
| --- | --- | --- |
| Next.js frontend | Vercel | `wearly-web` |
| Express API | Render Web Service | `wearly-backend` |
| PostgreSQL | Render Postgres | Managed database, no source directory |

## 1. Upload the source

Push the parent project to a private GitHub repository. Include both apps' package.json and package-lock.json, source files, frontend public assets, and backend scripts/schema.sql. Exclude .env files, node_modules, .next, dist and generated artifacts. Configure credentials in hosting dashboards.

## 2. Create the database

Prisma Postgres is also supported. Prisma ORM 7 is installed in the backend, and `npm run build` generates its client before compiling. Create a database in your signed-in Prisma Console, near your backend region. Under **Connect to your database**, generate and copy both PostgreSQL connection strings. On the Render backend set `DATABASE_URL` to the pooled URL and `DIRECT_URL` to the direct URL. Keep `sslmode=require` on both. The app uses DATABASE_URL; `npm run db:setup` uses DIRECT_URL when set. Use PostgreSQL URLs (`postgres://` or `postgresql://`), not an Accelerate `prisma+postgres://` URL. These credentials belong only in backend environment variables. See [Prisma's connection guide](https://www.prisma.io/docs/postgres/database/connecting-to-your-database).

Create Render Postgres in the same region as the backend. Copy its internal database URL into the backend's DATABASE_URL environment variable. Local DBngin/Postgres databases and accounts are not transferred automatically. Use a separate database migration/export if you need to move existing accounts.

## 3. Deploy the API

Create a Render **Web Service** from the repository:

- Root directory: `wearly-backend`
- Runtime: Node
- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm run db:setup && npm start`
- Health check path: `/api/health`
- Node version: use a supported Node 22 release consistently for both apps (set `NODE_VERSION=22` on Render).

Set these environment variables:

```env
NODE_ENV=production
DATABASE_URL=<Render internal Postgres connection URL>
WEB_ORIGIN=https://<your-frontend-domain>
CORS_ORIGIN=https://<your-frontend-domain>
```

Render supplies PORT; the server already listens on that port and 0.0.0.0. The startup schema setup is idempotent and suitable for the initial single-service setup. For multiple replicas, run schema migrations once using a dedicated deployment step instead.

Configure MAIL_DELIVERY_URL and MAIL_DELIVERY_SECRET for the trusted mail webhook if users need password reset emails. The app reports recovery as unavailable in production until mail is configured.

Verify `https://<your-api>.onrender.com/api/health` responds successfully.

## 4. Deploy the frontend

Import the same repository into Vercel:

- Root directory: `wearly-web`
- Framework preset: Next.js
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: leave the Next.js default
- Node version: supported Node 22 release

Set before building:

```env
BACKEND_URL=https://<your-api>.onrender.com
NEXT_PUBLIC_API_URL=/api/backend
```

BACKEND_URL is the API origin without `/api`: next.config.ts adds `/api` when forwarding requests. Keep the browser API URL relative to preserve first-party session cookies. Leave NEXT_PUBLIC_DEMO_MODE disabled/unset. Never put DATABASE_URL or mail secrets in the frontend or any NEXT_PUBLIC variable.

After Vercel gives you its final URL, set WEB_ORIGIN and CORS_ORIGIN to that exact origin on Render (no trailing slash) and redeploy/restart the backend. Update them again if you attach a custom domain. Redeploy the frontend whenever you change BACKEND_URL, because the rewrite is configured at build time.

## 5. Verify the deployed flow

Check `https://<frontend>/api/backend/health`, then signup, signin, sample import, saving, reload and signout on the frontend domain. HTTPS is required for production session cookies. Uploaded photos currently live inside the database-backed account library; the existing cloud library limit is 8 MB. Move images to private object storage before supporting large wardrobes.

Resolve the Next.js security advisory currently reported by the build before making this a public production deployment.

Official references:

- [Vercel monorepos and root directories](https://vercel.com/docs/monorepos)
- [Render monorepo services](https://render.com/docs/monorepo-support)
- [Render Express deployment](https://render.com/docs/deploy-node-express-app)
- [Render Postgres connections](https://render.com/docs/postgresql-creating-connecting)

See [backend Prisma documentation](../../wearly-backend/prisma/README.md) for typed model queries and baselining an existing database before adopting Prisma migrations. The current Render startup command remains compatible.
