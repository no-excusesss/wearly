import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { DataType, newDb } from 'pg-mem';

// Isolated test adapter only. Production always uses the configured PostgreSQL pool.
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
const adapter = memory.adapters.createPg();
pg.Pool = adapter.Pool;
const { app } = await import('../src/server.js');
const { closePool } = await import('../src/db.js');
const server = app.listen(0, '127.0.0.1');
await new Promise<void>((resolve) => server.once('listening', resolve));
const address = server.address();
assert(address && typeof address === 'object');
const base = `http://127.0.0.1:${address.port}/api`;
async function request(
  path: string,
  method = 'GET',
  body?: unknown,
  cookie?: string,
  origin?: string,
) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(origin ? { Origin: origin } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '',
    headers: response.headers,
  };
}
let checks = 0;
const expect = (actual: unknown, expected: unknown) => {
  assert.deepEqual(actual, expected);
  checks++;
};
try {
  expect((await request('/me/state')).status, 401);
  const alice = await request('/auth/signup', 'POST', {
    name: 'Alice',
    email: 'alice@example.com',
    password: 'a-safe-password',
    gender: 'woman',
  });
  expect(alice.status, 201);
  assert(alice.cookie);
  expect(alice.headers.get('set-cookie')?.includes('HttpOnly'), true);
  expect(alice.body.user.password_hash, undefined);
  const bob = await request('/auth/signup', 'POST', {
    name: 'Bob',
    email: 'bob@example.com',
    password: 'b-safe-password',
    gender: 'man',
  });
  expect(bob.status, 201);
  expect(alice.body.user.gender, 'woman');
  expect(bob.body.user.gender, 'man');
  const genderChange = await request(
    `/users/${bob.body.user.id}`,
    'PATCH',
    { gender: 'woman' },
    bob.cookie,
  );
  expect(genderChange.status, 200);
  expect(
    (await request('/auth/me', 'GET', undefined, bob.cookie)).body.user.gender,
    'woman',
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'PATCH',
        { gender: 'nonbinary' },
        bob.cookie,
      )
    ).body.user.gender,
    'nonbinary',
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'PATCH',
        { gender: null },
        bob.cookie,
      )
    ).status,
    400,
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'PATCH',
        { gender: '' },
        bob.cookie,
      )
    ).status,
    400,
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'PATCH',
        { gender: 'invalid' },
        bob.cookie,
      )
    ).status,
    400,
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'PATCH',
        { gender: 'man' },
        bob.cookie,
      )
    ).body.user.gender,
    'man',
  );
  expect(
    (
      await request(
        `/users/${bob.body.user.id}`,
        'GET',
        undefined,
        alice.cookie,
      )
    ).status,
    403,
  );
  expect(
    (await request('/auth/me', 'GET', undefined, alice.cookie)).body.user.id,
    alice.body.user.id,
  );
  expect(
    (
      await request('/auth/signup', 'POST', {
        name: 'Attacker',
        email: 'alice@example.com',
        password: 'another-password',
      })
    ).status,
    409,
  );
  const state = {
    wardrobe: [],
    outfits: [],
    feedback: [],
    wearEvents: [],
    plans: [],
    trips: [],
    settings: { reminders: false, reminderTime: '08:00' },
  };
  const save = await request(
    '/me/state',
    'PUT',
    { state, expectedRevision: 0 },
    alice.cookie,
  );
  expect(save.status, 200);
  expect(save.body.revision, 1);
  const wrongAccount = await request(
    '/me/state',
    'PUT',
    { state, expectedRevision: 1, expectedAccountId: bob.body.user.id },
    alice.cookie,
  );
  expect(wrongAccount.status, 409);
  expect(
    wrongAccount.body.error,
    'Your backend session changed. Sign in again before syncing.',
  );
  expect(
    (await request('/me/state', 'GET', undefined, alice.cookie)).body.revision,
    1,
  );
  expect(
    (await request('/me/state', 'GET', undefined, alice.cookie)).body.state,
    state,
  );
  expect(
    (await request('/me/state', 'GET', undefined, bob.cookie)).body.state,
    null,
  );
  expect(
    (
      await request(
        '/me/state',
        'PUT',
        { state, expectedRevision: 0 },
        alice.cookie,
      )
    ).status,
    409,
  );
  expect(
    (
      await request(
        '/me/state',
        'PUT',
        { state: { wardrobe: 'broken' }, expectedRevision: 1 },
        alice.cookie,
      )
    ).status,
    400,
  );
  expect(
    (
      await request(
        '/me/state',
        'PUT',
        { state, expectedRevision: 1 },
        alice.cookie,
        'https://attacker.invalid',
      )
    ).status,
    403,
  );
  const item = await request(
    `/users/${alice.body.user.id}/wardrobe`,
    'POST',
    {
      name: 'Linen shirt',
      category: 'top',
      color: 'White',
      imageUri: '/test.png',
    },
    alice.cookie,
  );
  expect(item.status, 201);
  expect(
    (
      await request(
        `/wardrobe/${item.body.item.id}`,
        'PATCH',
        { name: 'Stolen' },
        bob.cookie,
      )
    ).status,
    404,
  );
  expect(
    (
      await request(
        `/wardrobe/${item.body.item.id}`,
        'PATCH',
        { name: 'Updated shirt' },
        alice.cookie,
      )
    ).body.item.name,
    'Updated shirt',
  );
  const reset = await request('/auth/forgot-password', 'POST', {
    email: 'alice@example.com',
  });
  expect(reset.status, 200);
  const token = new URL(reset.body.developmentResetUrl).searchParams.get(
    'token',
  );
  assert(token);
  expect(
    (
      await request('/auth/reset-password', 'POST', {
        token,
        password: 'fresh-password',
      })
    ).status,
    200,
  );
  expect(
    (await request('/auth/me', 'GET', undefined, alice.cookie)).status,
    401,
  );
  expect(
    (
      await request('/auth/reset-password', 'POST', {
        token,
        password: 'fresh-password',
      })
    ).status,
    400,
  );
  const signedIn = await request('/auth/signin', 'POST', {
    email: 'alice@example.com',
    password: 'fresh-password',
  });
  expect(signedIn.status, 200);
  expect(
    (
      await request(
        '/auth/change-password',
        'POST',
        { currentPassword: 'wrong-password', password: 'newer-password' },
        signedIn.cookie,
      )
    ).status,
    400,
  );
  const changed = await request(
    '/auth/change-password',
    'POST',
    { currentPassword: 'fresh-password', password: 'newer-password' },
    signedIn.cookie,
  );
  expect(changed.status, 200);
  expect(
    (await request('/auth/me', 'GET', undefined, signedIn.cookie)).status,
    401,
  );
  expect(
    (await request('/auth/logout', 'POST', undefined, changed.cookie)).status,
    200,
  );
  expect(
    (await request('/auth/me', 'GET', undefined, changed.cookie)).status,
    401,
  );
  console.log(
    `PASS: ${checks} backend security/sync assertions (isolated SQL emulator; not live PostgreSQL).`,
  );
} finally {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await closePool();
}
