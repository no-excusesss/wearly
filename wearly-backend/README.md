# WEARLY Backend

This is the local backend API for the WEARLY Expo and Next.js apps.

Prisma ORM 7 and its PostgreSQL adapter are installed. Models map the existing tables, and the client is available in `src/prisma.ts`. See [Prisma setup and migrations](prisma/README.md). `npm run build` generates Prisma Client before compiling; the existing API SQL queries and startup command continue to work.

## First-time setup

1. Make sure DBngin PostgreSQL is running.
2. In TablePlus, create the database if you have not already:

```sql
CREATE DATABASE wearly_dev;
```

3. Check `.env`.

Default DBngin usually uses user `postgres` with no password:

```env
DATABASE_URL=postgres://postgres@127.0.0.1:5432/wearly_dev
```

If you set a password, change it to:

```env
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@127.0.0.1:5432/wearly_dev
```

4. Create/update tables:

```powershell
npm run db:setup
```

Run this command again after pulling schema changes; it safely adds gender, session, password-recovery and versioned web-library tables without removing existing wardrobe or outfit records.

5. Start the backend:

```powershell
npm run dev
```

Health check:

```text
http://localhost:4000/api/health
```

## iPhone note

The API now requires a server-validated session for account/wardrobe/outfit endpoints. Mobile clients must retain the session cookie; passing a user ID alone is no longer authorization. The Next.js app uses a first-party proxy and authenticated `/api/me/state` aggregate for cloud sync. See [web deployment notes](../wearly-web/docs/features-and-deployment.md) for setup, migration, mail configuration and test coverage.

`WEB_ORIGIN` must match the web preview/deployment origin. Production cookies require HTTPS and `NODE_ENV=production`. Password recovery needs a trusted `MAIL_DELIVERY_URL` webhook and `MAIL_DELIVERY_SECRET`; without mail configuration production recovery returns an explicit unavailable response.

Run `npm run test:security` for isolated session, ownership, reset and sync-conflict tests. This uses a SQL emulator only in the test script, not a production fallback. Run `npm run build` then `npm start` for the compiled server.

Your iPhone cannot use `localhost` to reach your computer. Use your PC's Wi-Fi IP for the Expo app later, for example:

```text
http://192.168.1.162:4000/api
```
