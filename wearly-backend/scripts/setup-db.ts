import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import pg from 'pg';
import { config } from '../src/config.js';

// Schema changes bypass hosted connection poolers; local setups keep using
// DATABASE_URL when no separate administrative connection is configured.
const pool = new pg.Pool({
  connectionString: process.env.DIRECT_URL || config.databaseUrl,
});

const dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(dirname, 'schema.sql');

async function setup() {
  const schema = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schema);
  console.log('WEARLY database schema is ready.');
}

setup()
  .catch((error) => {
    console.error('Database setup failed.');
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
