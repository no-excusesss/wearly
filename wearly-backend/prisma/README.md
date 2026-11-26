# Prisma ORM 7 in Wearly

Prisma CLI, Prisma Client and the PostgreSQL adapter are installed in this backend. The generated client maps Wearly's six existing SQL tables and is available from `src/prisma.ts`:

```ts
import { prisma } from './prisma.js';
const count = await prisma.wardrobeItem.count();
```

Existing API routes continue to use their tested SQL queries. Prisma shares the existing pg pool and is available for typed model queries; installing it does not automatically rewrite existing routes.

## Connection URLs

- `DATABASE_URL`: pooled PostgreSQL URL for application queries.
- `DIRECT_URL`: direct PostgreSQL URL for table setup, Prisma CLI and migrations; falls back to DATABASE_URL for local development.
- Preserve `sslmode=require` in both Prisma Postgres URLs. Configure credentials in the backend's environment only.

## Generate and verify

Run commands from `wearly-backend`:

```text
npm run prisma:generate
npm run prisma:validate
npm run test:prisma
```

Generation also runs before dev, typecheck and build. Generated code is excluded from Git. `test:prisma` performs read-only count queries against all six tables in the configured database, logging no user data. `npm run prisma:studio` opens the data browser for that database.

## Migrations

`migrations/0001_init/migration.sql` contains the existing SQL schema, including pgcrypto and the partial Google account index. The existing `npm run db:setup` startup command remains compatible and does not erase tables or data.

For a **brand-new empty database**, Prisma can create the tables using:

```text
npm run db:migrate:deploy
```

For a database **already initialized by Wearly**, first verify that its tables match the baseline SQL. Then record that baseline as applied:

```text
npx prisma migrate resolve --applied 0001_init
npm run db:migrate:deploy
```

Baselining records migration history; it is not a schema repair. Do not mark the baseline applied to a database that lacks these tables. Once future schema changes are managed by Prisma migrations, use `db:migrate:deploy` in the deployment startup/migration step instead of relying on the legacy setup script for those future changes.

`prisma migrate dev` is a development workflow that can require a shadow database and may propose a reset. Use it only with a disposable development database, never the production Prisma Postgres URL. This installation does not run resets, development migrations, or schema changes on the hosted database.

The Effect override in package.json updates Prisma config's pinned transitive dependency to a compatible patched 3.x version. Keep it until the Prisma 7 dependency pin includes that fix.
