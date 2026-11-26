// Local development entry point: start the real API before the web app.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const webRoot = fileURLToPath(new URL('../', import.meta.url));
const backendRoot = path.resolve(webRoot, '../wearly-backend');
const args = process.argv.slice(2);
const portFlag = args.findIndex(arg => arg === '--port' || arg === '-p');
const port = Number(portFlag >= 0 ? args[portFlag + 1] : process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Choose a valid port with --port 3201.');
const backendURL = new URL(process.env.BACKEND_URL || 'http://localhost:4000');
const children = new Set();
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
function launch(commandArgs, cwd, env) {
  const child = spawn(process.execPath, commandArgs, { cwd, env: { ...process.env, ...env }, stdio: 'inherit', windowsHide: true });
  children.add(child);
  child.on('error', error => { console.error(error.message); stop(1); });
  child.on('exit', code => { children.delete(child); if (!stopping) stop(code || 0); });
  return child;
}
async function healthy() {
  try {
    const response = await fetch(new URL('/api/health', backendURL), { signal: AbortSignal.timeout(1500) });
    const body = await response.json();
    return response.ok && body.ok === true && body.service === 'wearly-backend';
  } catch { return false; }
}
async function ensurePortFree() {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(`Port ${port} is already in use. Choose another with npm run dev:full -- --port 3201.`)));
    server.listen(port, () => server.close(resolve));
  });
}
try {
  await ensurePortFree();
  if (!await healthy()) {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(backendURL.hostname)) throw new Error('The configured remote Wearly API is unavailable. Restore it before starting the app.');
    if (!existsSync(path.join(backendRoot, 'node_modules/tsx'))) throw new Error('Install backend dependencies first: cd ../wearly-backend && npm install');
    console.log('Starting the Wearly API with your configured PostgreSQL database…');
    const api = launch(['--import', 'tsx', 'src/server.ts'], backendRoot, { PORT: backendURL.port || '4000', WEB_ORIGIN: `http://localhost:${port}` });
    let ready = false;
    for (let attempt = 0; attempt < 30 && !stopping && api.exitCode === null; attempt++) {
      if (await healthy()) { ready = true; break; }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!ready) throw new Error('The API could not start. Check PostgreSQL and run npm run db:setup in wearly-backend.');
  } else {
    console.log('Using the running Wearly API. Ensure its WEB_ORIGIN allows this web port.');
  }
  console.log(`Wearly is starting at http://localhost:${port}`);
  launch(['node_modules/next/dist/bin/next', 'dev', '-p', String(port)], webRoot, { BACKEND_URL: backendURL.origin });
} catch (error) { console.error(error.message); stop(1); }
