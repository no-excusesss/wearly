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
const { recommendOutfit, reviewOutfitSwap } = load('lib/stylist.ts');
const { seedWardrobe, categories, occasions } = load('lib/data.ts');
const { itemMatchesGender, outfitMatchesGender } = load('lib/gender.ts');
const wardrobe = seedWardrobe.filter(
  (item) => !item.audience || item.audience.includes('man'),
);
const input = {
  occasion: 'casual',
  moods: ['confident'],
  wardrobe,
  selectedCategories: categories.map((category) => category.id),
  history: [],
};
let checks = 0;
function check(name, value) {
  assert(value, name);
  checks++;
}
for (const occasion of occasions.filter((entry) => entry.id !== 'custom')) {
  const result = recommendOutfit({ ...input, occasion: occasion.id });
  check(
    `${occasion.id} has suitable shoes`,
    result?.items.some((item) => item.category === 'shoes'),
  );
  const ids = result.items.map((item) => item.category);
  check(
    `${occasion.id} is complete`,
    ids.includes('dress') || (ids.includes('top') && ids.includes('bottom')),
  );
  if (occasion.id === 'gym')
    check(
      'Gym excludes formal shoes and layers',
      result.items.every(
        (item) => !/(loafer|oxford|chino|polo|cardigan|dress)/i.test(item.name),
      ),
    );
}
const baseline = recommendOutfit(input);
assert(baseline);
const locked = baseline.items.find((item) => item.category === 'top');
check(
  'Locked piece stays',
  recommendOutfit({ ...input, lockedItemIds: [locked.id] })?.items.some(
    (item) => item.id === locked.id,
  ),
);
check(
  'Missing lock never silently ignored',
  recommendOutfit({ ...input, lockedItemIds: ['missing'] }) === null,
);
const unavailable = wardrobe.map((item) =>
  item.id === locked.id ? { ...item, availability: 'wash' } : item,
);
check(
  'Laundry unavailable lock rejected',
  recommendOutfit({
    ...input,
    wardrobe: unavailable,
    lockedItemIds: [locked.id],
  }) === null,
);
check(
  'No shoes never generates incomplete look',
  recommendOutfit({
    ...input,
    wardrobe: wardrobe.filter((item) => item.category !== 'shoes'),
  }) === null,
);
const shoe = baseline.items.find((item) => item.category === 'shoes');
const swap = recommendOutfit({
  ...input,
  lockedItemIds: baseline.items
    .filter((item) => item.id !== shoe.id)
    .map((item) => item.id),
  excludedItemIds: [shoe.id],
});
check(
  'Swap preserves all other pieces',
  swap &&
    baseline.items
      .filter((item) => item.id !== shoe.id)
      .every((item) => swap.items.some((entry) => entry.id === item.id)) &&
    !swap.items.some((item) => item.id === shoe.id),
);
const hot = recommendOutfit({
  ...input,
  weather: {
    temperature: 32,
    rain: false,
    indoors: false,
    location: 'Lagos',
    fetchedAt: new Date().toISOString(),
  },
});
check(
  'Hot outdoors skips unnecessary jacket',
  hot && !hot.items.some((item) => item.category === 'jacket'),
);
const learned = recommendOutfit({
  ...input,
  feedback: [
    {
      id: 'feedback',
      outfitId: 'test',
      itemIds: baseline.items.map((item) => item.id),
      occasion: 'casual',
      reason: 'love',
      createdAt: new Date().toISOString(),
    },
  ],
});
check(
  'Positive feedback affects ranking score',
  learned.score > baseline.score,
);
const gym = recommendOutfit({
  ...input,
  occasion: 'custom',
  customOccasion: {
    name: 'Training session',
    details: 'Gym workout, running and lifting weights.',
  },
});
check(
  'Custom gym brief enforces athletic pieces',
  gym && !gym.items.some((item) => /chino|loafer|polo/i.test(item.name)),
);
const training = recommendOutfit({ ...input, occasion: 'gym' });
const trainingShoe = training.items.find((item) => item.category === 'shoes');
const loafers = wardrobe.find((item) => /loafer/i.test(item.name));
const gymReview = reviewOutfitSwap(
  { ...input, occasion: 'gym' },
  training.items,
  trainingShoe.id,
  loafers,
);
check(
  'Manual gym swap rejects loafers with a reason',
  !gymReview.matches &&
    gymReview.reasons.some((reason) => /training-ready/.test(reason)),
);
check(
  'Unsuitable gym swap offers athletic alternative',
  gymReview.alternative &&
    /running|trainer|sneaker/i.test(gymReview.alternative.name),
);
check(
  'Suggested alternative passes exact-outfit review',
  reviewOutfitSwap(
    { ...input, occasion: 'gym' },
    training.items,
    trainingShoe.id,
    gymReview.alternative,
  ).matches,
);
check(
  'Review never mutates source outfit',
  training.items.some((item) => item.id === trainingShoe.id) &&
    !training.items.some((item) => item.id === loafers.id),
);
check(
  'Custom gym swap uses custom occasion brief',
  !reviewOutfitSwap(
    {
      ...input,
      occasion: 'custom',
      customOccasion: { name: 'Workout', details: 'Gym running session' },
    },
    training.items,
    trainingShoe.id,
    loafers,
  ).matches,
);
check(
  'Review rejects wrong category',
  !reviewOutfitSwap(input, baseline.items, shoe.id, locked).matches,
);
check(
  'Review rejects item already in another slot',
  !reviewOutfitSwap(
    input,
    baseline.items,
    shoe.id,
    baseline.items.find((item) => item.id !== shoe.id),
  ).matches,
);
check(
  'Unavailable replacement cannot receive good-match review',
  !reviewOutfitSwap(input, baseline.items, shoe.id, {
    ...shoe,
    availability: 'wash',
  }).matches,
);
check(
  'Good replacement receives concrete review',
  reviewOutfitSwap(input, baseline.items, shoe.id, shoe).matches &&
    reviewOutfitSwap(input, baseline.items, shoe.id, shoe).reasons.length >= 2,
);
const noAlternative = reviewOutfitSwap(
  { ...input, occasion: 'gym', wardrobe: [loafers] },
  training.items,
  trainingShoe.id,
  loafers,
);
check(
  'No valid alternative is reported honestly',
  !noAlternative.matches && !noAlternative.alternative,
);
const heavy = {
  ...wardrobe.find((item) => item.category === 'jacket'),
  warmth: 3,
  name: 'Heavy wool winter coat',
};
const hotReview = reviewOutfitSwap(
  {
    ...input,
    weather: {
      temperature: 32,
      rain: false,
      location: 'Lagos',
      fetchedAt: new Date().toISOString(),
    },
  },
  [...baseline.items.filter((item) => item.category !== 'jacket'), heavy],
  heavy.id,
  heavy,
);
check(
  'Manual swaps respect hot outdoor weather',
  !hotReview.matches && hotReview.reasons.some((reason) => /warm/.test(reason)),
);
const bag = wardrobe.find(
  (item) =>
    item.category === 'accessory' && /bag|tote|backpack/i.test(item.name),
);
const watch = wardrobe.find(
  (item) => item.category === 'accessory' && /watch/i.test(item.name),
);
const twoAccessories = [
  ...training.items.filter((item) => item.category !== 'accessory'),
  bag,
  watch,
];
check(
  'Separate accessory slots are not deduplicated by category',
  !reviewOutfitSwap(input, twoAccessories, bag.id, watch).matches,
);
const feminineDefault = seedWardrobe.find((item) => item.category === 'dress');
check(
  'Male profiles exclude feminine default dresses',
  !itemMatchesGender(feminineDefault, 'man'),
);
check(
  'Woman and nonbinary profiles include intended dress defaults',
  itemMatchesGender(feminineDefault, 'woman') &&
    itemMatchesGender(feminineDefault, 'nonbinary'),
);
check(
  'Known legacy defaults missing audience tags still respect gender',
  !itemMatchesGender(
    { ...feminineDefault, isDefault: undefined, audience: undefined },
    'man',
  ),
);
check(
  'Personal uploads are retained regardless of gender',
  itemMatchesGender(
    { ...feminineDefault, id: 'owned-upload', isDefault: false },
    'man',
  ),
);
check(
  'Outfit gender filtering uses every piece',
  !outfitMatchesGender(
    { ...baseline, items: [...baseline.items, feminineDefault] },
    'man',
  ),
);
console.log(
  `PASS: ${checks} stylist constraints, weather, feedback and lock/swap assertions.`,
);
