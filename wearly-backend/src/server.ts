import cors from 'cors';
import express from 'express';

import { config } from './config.js';
import { closePool, query } from './db.js';
import { errorHandler } from './errors.js';
import { router } from './routes.js';

export const app = express();

const allowedOrigins = new Set([
  config.webOrigin,
  ...(config.corsOrigin === '*' ? [] : config.corsOrigin.split(',')),
  ...(!config.production
    ? [
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3100',
        'http://127.0.0.1:3001',
      ]
    : []),
]);
app.use(
  cors({
    origin: (origin, callback) =>
      callback(null, !origin || allowedOrigins.has(origin)),
    credentials: true,
  }),
);
app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    req.headers.origin &&
    !allowedOrigins.has(req.headers.origin)
  )
    return res.status(403).json({ error: 'This origin is not allowed.' });
  next();
});
app.use('/api', router);
app.use(errorHandler);

async function start() {
  await query('SELECT 1');
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`WEARLY backend running on http://localhost:${config.port}`);
    console.log(`Health check: http://localhost:${config.port}/api/health`);
  });
}

if (process.env.NODE_ENV !== 'test')
  start().catch(async (error) => {
    console.error('Failed to start WEARLY backend.');
    console.error(error);
    await closePool();
    process.exit(1);
  });
