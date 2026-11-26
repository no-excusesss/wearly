import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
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
const { emptyLibrary, migrateLibrary } = load('lib/library.ts');
const { importSampleWardrobe } = load('lib/sample-wardrobe.ts');
const { itemMatchesGender } = load('lib/gender.ts');
const { seedWardrobe } = load('lib/data.ts');
assert.equal(emptyLibrary().wardrobe.length, 0);
assert.equal(migrateLibrary({}).wardrobe.length, 0);
assert.equal(migrateLibrary({ wardrobe: [], seedVersion: 1 }).wardrobe.length, 0);
const personal = { ...seedWardrobe[0], id: 'personal-upload', isDefault: false, name: 'My own shirt' };
const original = { ...emptyLibrary(), wardrobe: [personal], outfits: [{ id: 'saved', items: [personal], createdAt: '2026-10-01', status: 'worn' }] };
for (const gender of ['man', 'woman', 'nonbinary']) {
  const added = importSampleWardrobe(original, gender);
  assert(added.wardrobe.length > 1);
  assert.strictEqual(added.wardrobe[0], personal);
  assert.strictEqual(added.outfits, original.outfits);
  assert(added.wardrobe.every(item => itemMatchesGender(item, gender)));
  const sample = added.wardrobe[1];
  const edited = { ...added, wardrobe: added.wardrobe.map(item => item.id === sample.id ? { ...item, name: 'My edited sample', availability: 'wash' } : item) };
  assert.strictEqual(importSampleWardrobe(edited, gender), edited);
  const removed = { ...edited, wardrobe: edited.wardrobe.filter(item => item.id !== sample.id) };
  const restored = importSampleWardrobe(removed, gender);
  assert.equal(restored.wardrobe.length, added.wardrobe.length);
  assert.equal(new Set(restored.wardrobe.map(item => item.id)).size, restored.wardrobe.length);
  assert.equal(migrateLibrary({ ...removed, seedVersion: 1, sneakerCatalogVersion: 0 }).wardrobe.length, removed.wardrobe.length);
}
console.log('PASS: Empty defaults, migration opt-in, all three profiles, repeat imports, edits, uploads, saved looks and removed samples.');

const women = importSampleWardrobe(emptyLibrary(), 'woman').wardrobe;
const men = importSampleWardrobe(emptyLibrary(), 'man').wardrobe;
for (const id of ['default-top-navy-polo', 'default-bottom-navy-chinos', 'default-jacket-charcoal-blazer', 'default-shoes-black-loafers']) {
  assert(!women.some(item => item.id === id), `Women import excludes ${id}`);
  const old = seedWardrobe.find(item => item.id === id);
  assert(!itemMatchesGender({ ...old, audience: ['woman', 'man', 'nonbinary'] }, 'woman'));
  assert(!itemMatchesGender({ ...old, id: `local-owner-${old.id}-1`, audience: ['woman', 'man', 'nonbinary'] }, 'woman'));
}
assert(women.some(item => item.id === 'default-dress-black-midi'));
assert(women.some(item => item.id === 'default-jacket-cream-cardigan'));
assert(women.some(item => item.id === 'default-shoes-white-sneakers'));
assert(!men.some(item => item.category === 'dress'));
assert(!men.some(item => item.id === 'default-shoes-nude-pumps'));
assert(seedWardrobe.every(item => item.audience?.length), 'All samples have explicit audiences');
assert(itemMatchesGender({ ...personal, audience: ['man'] }, 'woman'), 'Personal uploads remain visible');
console.log('PASS: Explicit women/men sample restrictions, neutral pieces, old imports and merged IDs.');
