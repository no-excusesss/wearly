/** Ephemeral test server. Never used by npm start/dev or real accounts. */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { DataType, newDb } from 'pg-mem';
process.env.NODE_ENV = 'test';
const memory = newDb();
memory.public.registerFunction({
  name: 'gen_random_uuid',
  returns: DataType.uuid,
  implementation: randomUUID,
  impure: true,
});
memory.public.none(
  (await readFile(new URL('./schema.sql', import.meta.url), 'utf8')).replace(
    'CREATE EXTENSION IF NOT EXISTS pgcrypto;',
    '',
  ),
);
pg.Pool = memory.adapters.createPg().Pool;
const { app } = await import('../src/server.js');
const server = app.listen(4100, '127.0.0.1', () =>
  console.log(
    'Ephemeral browser-test API on 127.0.0.1:4100. No real PostgreSQL connection.',
  ),
);
const stop = () => server.close(() => process.exit(0));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
