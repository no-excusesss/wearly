import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { chromium } from 'playwright-core';

const module = { exports: {} };
const code = ts.transpileModule(
  fs.readFileSync('lib/profile-patch.ts', 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
vm.runInThisContext(`(function(module,exports){${code}\n})`)(
  module,
  module.exports,
);
const { buildProfilePatch, readProfileFields } = module.exports;
let checks = 0;
const check = (name, condition) => {
  assert(condition, name);
  checks++;
};
const legacyProfile = {
  id: 'unit',
  name: 'Profile Test',
  email: 'unit@example.com',
  gender: 'man',
  avatarUrl: 'file:///device/private/photo.jpg',
  styles: [],
  moods: [],
};
check(
  'Legacy full sync omits unsupported device photo',
  !('avatarUrl' in buildProfilePatch(legacyProfile)),
);
check(
  'Gender-only sync does not resend avatar',
  JSON.stringify(buildProfilePatch(legacyProfile, ['gender'])) ===
    JSON.stringify({ gender: 'man' }),
);
check(
  'Name-only sync does not resend other fields',
  JSON.stringify(buildProfilePatch(legacyProfile, ['name'])) ===
    JSON.stringify({ name: 'Profile Test' }),
);
check(
  'Blank avatar explicitly clears photo with null',
  buildProfilePatch({ ...legacyProfile, avatarUrl: '' }, ['avatarUrl'])
    .avatarUrl === null,
);
const jpeg = 'data:image/jpeg;base64,AAAA';
check(
  'Uploaded raster photo is syncable',
  buildProfilePatch({ ...legacyProfile, avatarUrl: jpeg }, ['avatarUrl'])
    .avatarUrl === jpeg,
);
assert.throws(
  () => buildProfilePatch(legacyProfile, ['avatarUrl']),
  /Choose a JPG/,
);
checks++;
check(
  'Dirty fields exclude account identity keys',
  JSON.stringify(readProfileFields('["gender","id","email"]')) === '["gender"]',
);
check(
  'Old or malformed dirty fields use legacy recovery',
  readProfileFields('broken') === undefined &&
    readProfileFields(null) === undefined,
);

const base = process.env.TEST_BASE_URL ?? 'http://localhost:3001';
const api = 'http://127.0.0.1:4100/api';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
let page;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const patches = [];
  let offline = false;
  let delay = false;
  await context.route('**/api/backend/**', async (route) => {
    const endpoint = new URL(route.request().url()).pathname.replace(
      '/api/backend',
      '',
    );
    if (
      endpoint.startsWith('/users/') &&
      route.request().method() === 'PATCH'
    ) {
      patches.push(route.request().postDataJSON());
      if (offline)
        return route.fulfill({
          status: 503,
          json: { error: 'Backend temporarily unavailable.' },
        });
      if (delay) await new Promise((resolve) => setTimeout(resolve, 1400));
    }
    await route.fulfill({
      response: await route.fetch({ url: `${api}${endpoint}` }),
    });
  });
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}/signup`, { waitUntil: 'networkidle' });
  await page.getByLabel('Full name', { exact: true }).fill('Profile UI Test');
  await page
    .getByLabel('Email address', { exact: true })
    .fill(`profile-ui-${Date.now()}@example.com`);
  await page
    .getByLabel('Password', { exact: true })
    .fill('Profile-ui-password');
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('Profile-ui-password');
  await page.getByRole('button', { name: /Masculine/ }).click();
  await page.locator('.terms-check input').check();
  await page
    .getByRole('button', { name: 'Create my account', exact: true })
    .click();
  await page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
  // Reproduce the old mobile photo and boolean-only pending profile cache.
  await page.evaluate(() => {
    const profile = JSON.parse(localStorage.getItem('wearly-web-session'));
    profile.avatarUrl = 'file:///device/private/legacy-photo.jpg';
    localStorage.setItem(
      `wearly-profile:${profile.id}`,
      JSON.stringify(profile),
    );
    localStorage.setItem(`wearly-profile-dirty:${profile.id}`, 'true');
    localStorage.removeItem(`wearly-profile-fields:${profile.id}`);
  });
  await page.goto(`${base}/profile`, { waitUntil: 'networkidle' });
  await page
    .getByText('Private wardrobe · Cloud up to date', { exact: true })
    .waitFor();
  await page.waitForFunction(() => {
    const profile = JSON.parse(localStorage.getItem('wearly-web-session'));
    return (
      localStorage.getItem(`wearly-profile-dirty:${profile.id}`) !== 'true'
    );
  });
  check(
    'Legacy pending device photo no longer blocks backend sync',
    patches.length > 0 && patches.every((patch) => !('avatarUrl' in patch)),
  );
  check(
    'Unsupported photo falls back safely to initials',
    (await page.locator('[data-profile-avatar] img').count()) === 0,
  );
  await page
    .getByRole('button', { name: 'Edit personal details', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Edit personal details' });
  const trigger = dialog.getByRole('button', { name: 'Gender', exact: true });
  await trigger.click();
  const list = dialog.getByRole('listbox', { name: 'Gender', exact: true });
  check(
    'Custom dropdown presents three clear choices',
    (await list.getByRole('option').count()) === 3,
  );
  check(
    'Current choice has a visible selected state',
    (await list
      .getByRole('option', { name: /^Man\b/ })
      .getAttribute('aria-selected')) === 'true',
  );
  check(
    'Choices use readable text and generous targets',
    await list
      .getByRole('option')
      .evaluateAll((nodes) =>
        nodes.every(
          (node) =>
            node.getBoundingClientRect().height >= 44 &&
            parseFloat(
              getComputedStyle(node.querySelector('strong')).fontSize,
            ) >= 16,
        ),
      ),
  );
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  check(
    'Keyboard selection changes form draft only',
    (await dialog.locator('input[name="gender"]').inputValue()) === 'woman' &&
      (await page.evaluate(
        () => JSON.parse(localStorage.getItem('wearly-web-session')).gender,
      )) === 'man',
  );
  await trigger.click();
  await list.waitFor();
  await page.keyboard.press('Escape');
  check(
    'Escape closes picker without closing modal',
    (await dialog.isVisible()) &&
      (await trigger.getAttribute('aria-expanded')) === 'false',
  );
  check(
    'Escape returns focus to picker trigger',
    await trigger.evaluate((node) => node === document.activeElement),
  );
  await trigger.click();
  await page.keyboard.press('n');
  await page.keyboard.press('Enter');
  check(
    'Typeahead selection works',
    (await dialog.locator('input[name="gender"]').inputValue()) === 'nonbinary',
  );
  await trigger.click();
  await list.getByRole('option', { name: /^Woman\b/ }).click();
  await trigger.click();
  await dialog.getByLabel('Name', { exact: true }).click();
  check(
    'Outside click closes only the dropdown',
    (await dialog.isVisible()) &&
      (await trigger.getAttribute('aria-expanded')) === 'false',
  );
  await dialog.getByLabel('Name', { exact: true }).fill('Updated Profile UI');
  delay = true;
  await dialog
    .getByRole('button', { name: 'Save details', exact: true })
    .click();
  await dialog.getByText('Saving your profile', { exact: true }).waitFor();
  check(
    'Pending save does not claim backend success',
    (await dialog.getByText('Profile updated', { exact: true }).count()) === 0,
  );
  await dialog.getByText('Profile updated', { exact: true }).waitFor();
  delay = false;
  check(
    'Confirmed save has concise backend success message',
    await dialog
      .getByText('Your name and gender are saved to your account.', {
        exact: true,
      })
      .isVisible(),
  );
  const detailsPatch = patches.at(-1);
  check(
    'Details save sends only name and gender',
    JSON.stringify(Object.keys(detailsPatch).sort()) === '["gender","name"]' &&
      detailsPatch.gender === 'woman',
  );
  await dialog.screenshot({ path: 'artifacts/profile-details-confirmed.png' });
  await trigger.click();
  await dialog.screenshot({ path: 'artifacts/gender-picker-desktop.png' });
  await list.getByRole('option', { name: /^Man\b/ }).click();
  offline = true;
  await dialog
    .getByRole('button', { name: 'Save details', exact: true })
    .click();
  await dialog.getByText('Saved on this device', { exact: true }).waitFor();
  check(
    'Backend failure is distinct from confirmed save',
    (await dialog.locator('.details-save-notice.is-pending').isVisible()) &&
      (await dialog.getByText('Profile updated', { exact: true }).count()) ===
        0,
  );
  check(
    'Pending save provides an explicit retry action',
    await dialog
      .getByRole('button', { name: 'Retry sync', exact: true })
      .isVisible(),
  );
  offline = false;
  await dialog.getByRole('button', { name: 'Retry sync', exact: true }).click();
  await dialog.getByText('Profile updated', { exact: true }).waitFor();
  const backend = await page.evaluate(
    async () => (await (await fetch('/api/backend/auth/me')).json()).user,
  );
  check(
    'Retry confirms correct backend name and gender',
    backend.name === 'Updated Profile UI' && backend.gender === 'man',
  );
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await trigger.click();
    check(
      `${width}px: dropdown options stay inside viewport`,
      await list.getByRole('option').evaluateAll((nodes) =>
        nodes.every((node) => {
          const r = node.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth;
        }),
      ),
    );
    if (width === 390)
      await dialog.screenshot({ path: 'artifacts/gender-picker-mobile.png' });
    await page.keyboard.press('Escape');
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByTestId('avatar-input')
    .setInputFiles('public/occasions/man/work.png');
  await page.waitForFunction(() =>
    JSON.parse(
      localStorage.getItem('wearly-web-session'),
    ).avatarUrl?.startsWith('data:image/jpeg'),
  );
  await page.waitForFunction(() => {
    const profile = JSON.parse(localStorage.getItem('wearly-web-session'));
    return (
      localStorage.getItem(`wearly-profile-dirty:${profile.id}`) !== 'true'
    );
  });
  check(
    'New uploaded photo syncs independently',
    Object.keys(patches.at(-1)).length === 1 &&
      patches.at(-1).avatarUrl.startsWith('data:image/jpeg'),
  );
  check(
    'Uploaded photo replaces initials everywhere',
    (await page.locator('[data-profile-avatar] img').count()) === 4,
  );
  check('No browser runtime errors', errors.length === 0);
  console.log(
    `PASS: ${checks} profile UI, keyboard, save feedback, legacy photo and partial-sync assertions.`,
  );
} catch (error) {
  if (page && !page.isClosed())
    await page.screenshot({
      path: 'artifacts/profile-ui-diagnostic.png',
      fullPage: true,
    });
  throw error;
} finally {
  await browser.close();
}
