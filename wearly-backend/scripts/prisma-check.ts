import assert from 'node:assert/strict';
import { prisma } from '../src/prisma.js';
import { closePool } from '../src/db.js';

try {
  // Read-only verification against the configured database; no account data is logged.
  const counts = await Promise.all([
    prisma.user.count(), prisma.wardrobeItem.count(), prisma.outfit.count(),
    prisma.session.count(), prisma.passwordReset.count(), prisma.appState.count(),
  ]);
  assert(counts.every((count) => Number.isInteger(count) && count >= 0));
  console.log('PASS: Prisma Client queried all six existing tables without changing data.');
} finally {
  await prisma.$disconnect();
  await closePool();
}
