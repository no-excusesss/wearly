import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { chromium } from 'playwright-core';

const cache = new Map();
function load(filename) {
  filename = path.resolve(filename);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {
    filename,
  })(
    (name) => load(path.resolve(path.dirname(filename), `${name}.ts`)),
    module,
    module.exports,
  );
  return module.exports;
}
const { emptyLibrary } = load('lib/library.ts');
const { importSampleWardrobe } = load('lib/sample-wardrobe.ts');
const library = importSampleWardrobe(emptyLibrary(), 'man');
const profile = {
  id: `swap-test-${Date.now()}`,
  name: 'Swap Test',
  email: 'swap@wearly.local',
  gender: 'man',
  styles: [],
  moods: ['confident'],
};
const loafers = library.wardrobe.find((item) => /loafer/i.test(item.name));
library.wardrobe.push({
  ...loafers,
  id: 'swap-clean-shoe',
  name: 'Swap test training sneakers',
  style: 'Athletic',
  color: 'Silver',
  availability: 'clean',
  isDefault: false,
});
library.wardrobe.push({
  ...loafers,
  id: 'swap-wash-shoe',
  name: 'Wash test trainers',
  style: 'Athletic',
  availability: 'wash',
  isDefault: false,
});
const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let checks = 0;
const check = (name, condition) => {
  assert(condition, name);
  checks++;
};
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(
    ({ profile, library }) => {
      if (!localStorage.getItem('swap-test-initialized')) {
        localStorage.setItem('wearly-web-session', JSON.stringify(profile));
        localStorage.setItem(
          `wearly-library:${profile.id}`,
          JSON.stringify(library),
        );
        localStorage.setItem('swap-test-initialized', 'yes');
      }
    },
    { profile, library },
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/backend/**', (route) => route.abort());
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('wearly-web-state')));
  const chooseOccasion = async (label) => {
    await page.getByRole('button', { name: 'Occasion', exact: true }).click();
    await page.getByRole('option').filter({ hasText: label }).click();
  };
  const style = async () => {
    await page
      .getByRole('button', { name: 'Style my outfit', exact: true })
      .click();
    await page.locator('#styled-result').waitFor();
  };
  const shoes = () =>
    page.locator('#styled-result .result-image[data-category="shoes"]');
  const openShoes = async () => {
    await shoes()
      .getByRole('button', { name: 'Swap piece', exact: true })
      .click();
    await page.getByRole('dialog', { name: /^Swap / }).waitFor();
  };
  await page.goto(base + '/studio', { waitUntil: 'networkidle' });
  await chooseOccasion('Gym');
  await style();
  await page
    .getByRole('button', { name: 'Your outfit', exact: true })
    .click();
  const geometry = await page.evaluate(() => {
    const board = document.querySelector('.stage-outfit');
    const toggle = document.querySelector('.view-tabs').getBoundingClientRect();
    const stage = document.querySelector('.style-stage').getBoundingClientRect();
    const first = board.querySelector('figure').getBoundingClientRect();
    const image = document.querySelector(
      '.result-item-visual .item-image-sprite',
    );
    return {
      firstVisible: first.top >= stage.top && first.right <= stage.right,
      boardGap: toggle.top - board.getBoundingClientRect().bottom,
      controlsInsideStage: toggle.bottom <= stage.bottom,
      transform: getComputedStyle(image).transform,
    };
  });
  check('Outfit board starts at the first whole image', geometry.firstVisible);
  check('Board and toggle have breathing room', geometry.boardGap >= 16);
  check('Preview controls stay inside stage', geometry.controlsInsideStage);
  check(
    'Catalogue result is not zoomed/cropped',
    geometry.transform === 'none',
  );
  const result = page.locator('#styled-result');
  await result.getByRole('button', { name: 'Save look', exact: true }).click();
  await result
    .getByRole('button', { name: 'Wear this look', exact: true })
    .click();
  const original = (await state()).outfits[0];
  const originalShoe = original.items.find((item) => item.category === 'shoes');
  const wearSnapshot = (await state()).wearEvents[0];
  await openShoes();
  let dialog = page.getByRole('dialog', { name: /^Swap / });
  const options = await dialog.getByRole('option').allTextContents();
  const expected = library.wardrobe.filter(
    (item) =>
      item.category === 'shoes' &&
      item.id !== originalShoe.id &&
      (!item.audience || item.audience.includes('man')),
  );
  check(
    'Dropdown lists only alternatives in this category',
    options.length === expected.length &&
      expected.every((item) =>
        options.some((text) => text.includes(item.name)),
      ),
  );
  await dialog.getByRole('option').filter({ hasText: loafers.name }).click();
  check(
    'Unsuitable selection receives review',
    await dialog
      .getByText('This choice needs a rethink', { exact: true })
      .isVisible(),
  );
  check(
    'Better option asks for preference',
    await dialog
      .getByText('Would you prefer this instead?', { exact: true })
      .isVisible(),
  );
  check(
    'Selecting does not apply or create an outfit',
    (await state()).outfits[0].id === original.id,
  );
  const changePiece = dialog.getByRole('button', { name: 'Choose a different piece', exact: true });
  check('Change-piece control follows the compact button scale', await changePiece.evaluate((node) => {
    const style = getComputedStyle(node);
    return style.textDecorationLine === 'none' && style.backgroundColor === 'rgb(255, 121, 94)' && node.getBoundingClientRect().height >= 36;
  }));
  await changePiece.click();
  check('Change-piece button returns to category dropdown without applying', await dialog.getByRole('textbox', { name: 'Search shoes', exact: true }).isVisible() && (await state()).outfits[0].id === original.id);
  await dialog.getByRole('option').filter({ hasText: loafers.name }).click();
  await dialog.screenshot({ path: 'artifacts/swap-review-desktop.png' });
  await dialog
    .getByRole('button', { name: 'Use suggested alternative', exact: true })
    .click();
  let next = (await state()).outfits[0];
  check(
    'Confirmed swap creates a new unsaved look',
    next.id !== original.id && !next.saved && next.status === 'recommended',
  );
  check(
    'Every other piece remains unchanged',
    original.items
      .filter((item) => item.id !== originalShoe.id)
      .every((item) =>
        next.items.some(
          (entry) => JSON.stringify(entry) === JSON.stringify(item),
        ),
      ) && next.items.length === original.items.length,
  );
  check(
    'Original saved outfit stays unchanged',
    JSON.stringify(
      (await state()).outfits.find((item) => item.id === original.id),
    ) === JSON.stringify(original),
  );
  check(
    'Wear history snapshot stays unchanged',
    JSON.stringify((await state()).wearEvents[0]) ===
      JSON.stringify(wearSnapshot),
  );
  await result.getByRole('button', { name: 'Save look', exact: true }).click();
  await result
    .getByRole('button', { name: 'Wear this look', exact: true })
    .click();
  check(
    'Saving and wearing records chosen variant',
    (await state()).wearEvents[0].outfitId === next.id &&
      (await state()).outfits[0].saved,
  );
  await openShoes();
  dialog = page.getByRole('dialog', { name: /^Swap / });
  await dialog.getByRole('option').filter({ hasText: loafers.name }).click();
  await dialog
    .getByRole('button', { name: 'Keep my choice', exact: true })
    .click();
  next = (await state()).outfits[0];
  check(
    'Explicit preference keeps chosen mismatch',
    next.items.some((item) => item.id === loafers.id) &&
      /You preferred to keep/.test(next.explanation),
  );
  await openShoes();
  dialog = page.getByRole('dialog', { name: /^Swap / });
  await dialog
    .getByRole('option')
    .filter({ hasText: 'Wash test trainers' })
    .click();
  check(
    'Unavailable item has clear status and cannot be applied',
    await dialog
      .getByRole('button', { name: 'Keep my choice', exact: true })
      .isDisabled(),
  );
  await page.keyboard.press('Escape');
  check(
    'Escape closes dropdown and returns focus',
    !(await page.locator('.swap-picker').count()) &&
      (await shoes()
        .getByRole('button', { name: 'Swap piece', exact: true })
        .evaluate((node) => node === document.activeElement)),
  );
  await openShoes();
  dialog = page.getByRole('dialog', { name: /^Swap / });
  await dialog
    .getByRole('textbox', { name: 'Search shoes', exact: true })
    .fill('running');
  check(
    'Dropdown can be searched',
    (await dialog.getByRole('option').count()) >= 1 &&
      (await dialog.getByRole('option').allTextContents()).every((text) =>
        /running/i.test(text),
      ),
  );
  await page.keyboard.press('Tab');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  check(
    'Keyboard selection shows a good-match review',
    await dialog
      .getByText('A good match for this look', { exact: true })
      .isVisible(),
  );
  await dialog.getByRole('button', { name: 'Apply swap', exact: true }).click();
  check(
    'Good match applies exact selected item',
    (await state()).outfits[0].items.some((item) => /running/i.test(item.name)),
  );
  check('Outfit cards show swap without a Keep button', await page.locator('.piece-tools').getByRole('button', { name: 'Keep', exact: true }).count() === 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await openShoes();
  dialog = page.getByRole('dialog', { name: /^Swap / });
  await dialog.getByRole('option').filter({ hasText: loafers.name }).click();
  const bounds = await dialog.boundingBox();
  check(
    'Mobile dropdown stays within viewport',
    bounds.x >= 15 &&
      bounds.x + bounds.width <= 375 &&
      bounds.y >= 15 &&
      bounds.y + bounds.height <= 829,
  );
  check(
    'Mobile dropdown text remains readable',
    await dialog.evaluate(
      (node) => parseFloat(getComputedStyle(node).fontSize) >= 15,
    ),
  );
  await dialog
    .getByRole('button', { name: 'Use suggested alternative', exact: true })
    .scrollIntoViewIfNeeded();
  await dialog.screenshot({ path: 'artifacts/swap-review-mobile.png' });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  const beforeCancel = (await state()).outfits[0].id;
  await openShoes();
  await page.locator('#result-title').click();
  check(
    'Outside click cancels without modifying outfit',
    !(await page.locator('.swap-picker').count()) &&
      (await state()).outfits[0].id === beforeCancel,
  );
  await page.locator('.fitting-room').scrollIntoViewIfNeeded();
  const board = page.locator('.stage-outfit');
  await board.evaluate((node) => {
    node.scrollTop = 0;
  });
  check(
    'Mobile first garment is visible inside the stage',
    await board.evaluate(node => {
      const garment = node.querySelector('figure').getBoundingClientRect();
      const stage = document.querySelector('.style-stage').getBoundingClientRect();
      return garment.top >= stage.top && garment.left >= stage.left && garment.right <= stage.right;
    }),
  );
  check(
    'Mobile preview controls clear the outfit board',
    await page.evaluate(() => document.querySelector('.view-tabs').getBoundingClientRect().top >= document.querySelector('.stage-outfit').getBoundingClientRect().bottom),
  );
  await board.evaluate(node => { node.scrollLeft = node.scrollWidth; });
  check(
    'Mobile rail can reach the last piece',
    await board.evaluate(node => [...node.querySelectorAll('figure')].at(-1).getBoundingClientRect().right <= node.getBoundingClientRect().right + 8),
  );
  await page
    .locator('.fitting-room-visual')
    .screenshot({ path: 'artifacts/outfit-board-uncropped-mobile.png' });
  check(
    'No mobile horizontal overflow',
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  check('No browser runtime errors', errors.length === 0);
  console.log(
    `PASS: ${checks} swap, history preservation and responsive layout assertions.`,
  );
} finally {
  await browser.close();
}
