import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { pool } from './db.js';

// Share the application's existing pool; do not allocate another pool per request.
export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
