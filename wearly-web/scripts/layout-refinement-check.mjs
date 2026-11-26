import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3201';
await mkdir('artifacts/refinement', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
let checks = 0;
function check(name, value) { assert(value, name); checks++; }
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await context.addInitScript(() => localStorage.setItem('wearly-web-session', JSON.stringify({ id: 'refinement-test', name: 'UI Check', email: 'ui@wearly.local', gender: 'man', styles: [], moods: ['confident'] })));
  await context.route('**/api/backend/**', route => route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/wardrobe', { waitUntil: 'networkidle' });
  check('New wardrobe starts empty', await page.locator('.wardrobe-card').count() === 0);
  check('Own uploads remain available before importing', await page.getByRole('button', { name: 'Add a piece', exact: true }).first().isEnabled() && await page.getByRole('button', { name: 'Bulk upload', exact: true }).isEnabled());
  const importButton = page.getByRole('button', { name: 'Import sample wardrobe', exact: true });
  await importButton.click();
  await page.locator('.wardrobe-card').first().waitFor();
  const count = await page.locator('.wardrobe-card').count();
  await page.getByLabel('Availability for Blue straight-leg jeans', { exact: true }).selectOption('wash');
  await importButton.click();
  check('Repeat import keeps count and edits', await page.locator('.wardrobe-card').count() === count && await page.getByLabel('Availability for Blue straight-leg jeans', { exact: true }).inputValue() === 'wash');
  check('Import stays enabled', await importButton.isEnabled());
  await page.reload({ waitUntil: 'networkidle' });
  check('Imported items and changes survive reload', await page.locator('.wardrobe-card').count() === count && await page.getByLabel('Availability for Blue straight-leg jeans', { exact: true }).inputValue() === 'wash');
  const card = page.locator('.wardrobe-card').filter({ has: page.getByRole('heading', { name: 'Blue straight-leg jeans', exact: true }) });
  await card.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const rects = () => card.evaluate(node => [...node.querySelectorAll('.item-image-sprite, .wardrobe-item-tools a, .floating-button')].map(el => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  const before = await rects();
  await card.hover();
  await page.waitForTimeout(350);
  check('Hover keeps garment and controls in place', JSON.stringify(before) === JSON.stringify(await rects()));
  check('Wardrobe controls use compact standard sizes', await card.locator('.wardrobe-item-tools a, .floating-button').evaluateAll(nodes => nodes.every(n => n.getBoundingClientRect().height >= 32 && n.getBoundingClientRect().height <= 36)));
  await card.screenshot({ path: 'artifacts/refinement/wardrobe-hover.png' });

  for (const size of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size);
    await page.goto(base + '/studio', { waitUntil: 'networkidle' });
    const stage = page.locator('.style-stage');
    const initial = await stage.boundingBox();
    check(`${size.width}: studio is compact`, initial.height <= 620);
    if (size.width >= 1024) check(`${size.width}: studio fits the viewport at normal zoom`, initial.y + initial.height <= size.height + 1);
    const summary = page.locator('.studio-options > summary');
    await summary.click();
    const scroller = page.locator('.studio-control-scroll');
    await scroller.evaluate(node => { node.scrollTop = node.scrollHeight; });
    check(`${size.width}: expanding and scrolling preferences leaves stage fixed`, JSON.stringify(initial) === JSON.stringify(await stage.boundingBox()));
    check(`${size.width}: right panel actually scrolls`, await scroller.evaluate(node => node.scrollTop > 0 && node.scrollHeight > node.clientHeight));
    check(`${size.width}: primary action remains inside panel`, await page.locator('.style-button').evaluate(node => { const r = node.getBoundingClientRect(); const p = node.closest('.fit-controls').getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom; }));
    check(`${size.width}: all stage cards fit above navigation`, await page.locator('.stage-garment').evaluateAll(nodes => nodes.every(n => n.getBoundingClientRect().bottom < document.querySelector('.stage-switcher').getBoundingClientRect().top - 6)));
    check(`${size.width}: no horizontal page overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: `artifacts/refinement/studio-${size.width}.png`, fullPage: false });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/studio', '/wardrobe', '/saved', '/history', '/planner', '/insights', '/profile']) {
    await page.goto(base + route, { waitUntil: 'networkidle' });
    check(`${route}: no mobile horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (route === '/studio') check('Mobile garment rail does not clip the tops or bottoms of cards', await page.locator('.stage-garment').evaluateAll(nodes => { const rail = document.querySelector('.stage-outfit').getBoundingClientRect(); return nodes.every(node => { const r = node.getBoundingClientRect(); return r.top >= rail.top && r.bottom <= rail.bottom; }); }));
    await page.screenshot({ path: `artifacts/refinement/${route === '/studio' ? 'studio' : route.slice(1)}-mobile.png`, fullPage: true });
  }
  check('No runtime errors', errors.length === 0);
  console.log(`PASS: ${checks} sample import, stable hover, independent scroll and responsive layout assertions.`);
} finally { await browser.close(); }
