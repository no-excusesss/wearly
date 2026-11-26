import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
await mkdir('artifacts/compact', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
const report = [];
let checks = 0;
const check = (name, value) => { assert(value, name); checks++; };
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await context.addInitScript(() => localStorage.setItem('wearly-web-session', JSON.stringify({ id: 'compact-check', name: 'Jordan Ellis', gender: 'man', email: 'compact@wearly.local', styles: [], moods: ['confident'] })));
  await context.route('**/api/backend/**', r => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  async function audit(label) {
    const controls = await page.locator('button, input, select, textarea, a.button, .wardrobe-item-tools a').evaluateAll(nodes => nodes.filter(n => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && !['checkbox', 'radio', 'file', 'hidden', 'range'].includes(n.type)).map(n => ({ tag: n.tagName, name: n.getAttribute('aria-label') || n.textContent?.trim().slice(0, 60) || n.name, cls: n.className, height: Math.round(n.getBoundingClientRect().height), font: getComputedStyle(n).fontSize })).filter(n => n.tag !== 'TEXTAREA' && !n.cls.includes('upload-field') && !n.cls.includes('profile-avatar') && n.height > 50));
    report.push({ label, oversized: controls });
    check(`${label}: no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Import sample wardrobe', exact: true }).click();
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Style my outfit', exact: true }).click();
  await page.locator('#styled-result').waitFor();
  await audit('Generated outfit');
  await page.getByRole('button', { name: 'Swap piece', exact: true }).first().click();
  await audit('Swap picker');
  await page.getByRole('button', { name: 'Close swap picker' }).click();
  await page.locator('#styled-result').getByRole('button', { name: 'Save look', exact: true }).click();
  for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const route of ['/studio', '/wardrobe', '/saved', '/history', '/planner', '/insights', '/profile']) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await audit(`${size.width} ${route}`);
      if (route === '/studio') {
        check(`${size.width}: compact chips`, await page.locator('.studio-chips .chip').evaluateAll(nodes => nodes.every(n => n.getBoundingClientRect().height <= 36)));
        check(`${size.width}: compact primary action`, (await page.locator('.style-button').boundingBox()).height === 40);
        check(`${size.width}: compact depth toggle`, (await page.locator('.stage-depth-toggle').boundingBox()).height <= 36);
        await page.locator('.studio-options > summary').click();
        await audit(`${size.width} expanded studio`);
      }
      if (route === '/wardrobe') {
        check(`${size.width}: compact wardrobe fields`, await page.locator('.wardrobe-item-tools select').first().evaluate(n => n.getBoundingClientRect().height <= 40));
        check(`${size.width}: compact card menu`, (await page.locator('.floating-button').first().boundingBox()).height <= 36);
        await page.locator('.wardrobe-card').first().screenshot({ path: `artifacts/compact/wardrobe-card-${size.width}.png` });
        await page.getByRole('button', { name: 'Add a piece', exact: true }).first().click();
        await audit(`${size.width} wardrobe editor`);
        await page.screenshot({ path: `artifacts/compact/editor-${size.width}.png` });
        await page.getByRole('button', { name: /Close/ }).last().click();
        await page.getByRole('button', { name: 'Bulk upload', exact: true }).click();
        await audit(`${size.width} bulk upload`);
        await page.getByRole('button', { name: 'Close bulk upload' }).click();
      }
      if (route === '/profile') {
        await page.getByRole('button', { name: 'Edit personal details', exact: true }).click();
        await audit(`${size.width} account dialog`);
      }
      if (route === '/studio') await page.locator('.studio-control-scroll').evaluate(n => { n.scrollTop = 0; });
      await page.screenshot({ path: `artifacts/compact/${route === '/studio' ? 'studio' : route.slice(1)}-${size.width}.png`, fullPage: true });
    }
  }
  const auth = await browser.newContext();
  await auth.route('**/api/backend/**', r => r.abort());
  const authPage = await auth.newPage();
  for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await authPage.setViewportSize(size);
    for (const route of ['/signin', '/signup', '/forgot-password', '/reset-password']) {
      await authPage.goto(base + route, { waitUntil: 'networkidle' });
      check(`${size.width} ${route}: fields use compact height`, await authPage.locator('input:not([type=checkbox]):not([type=hidden])').evaluateAll(nodes => nodes.every(n => n.getBoundingClientRect().height <= 40)));
      check(`${size.width} ${route}: no horizontal overflow`, await authPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await authPage.screenshot({ path: `artifacts/compact/${route.slice(1)}-${size.width}.png`, fullPage: true });
    }
  }
  await writeFile('artifacts/compact/audit.json', JSON.stringify(report, null, 2));
  const oversized = report.filter(r => r.oversized.length);
  console.log('Oversized controls:', JSON.stringify(oversized));
  check('Every audited screen and dialog uses compact controls', oversized.length === 0);
  check('No runtime errors', errors.length === 0);
  console.log(`PASS: ${checks} compact control, form and responsive assertions.`);
} finally { await browser.close(); }
