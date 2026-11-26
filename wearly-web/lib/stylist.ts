import type {
  ClothingCategory,
  Mood,
  OccasionId,
  Outfit,
  StyleFeedback,
  WardrobeItem,
  WearEvent,
  WeatherContext,
} from './types';

export type StylingInput = {
  occasion: OccasionId;
  moods: Mood[];
  wardrobe: WardrobeItem[];
  selectedCategories: ClothingCategory[];
  history: Outfit[];
  customOccasion?: { name: string; details: string };
  profileStyles?: string[];
  feedback?: StyleFeedback[];
  wearEvents?: WearEvent[];
  lockedItemIds?: string[];
  excludedItemIds?: string[];
  weather?: WeatherContext;
  rediscover?: boolean;
};

type OccasionRules = {
  prefer: string[];
  avoid: string[];
  dressAllowed: boolean;
  explanation: string;
};

const rules: Record<OccasionId, OccasionRules> = {
  work: {
    prefer: [
      'tailored',
      'smart',
      'classic',
      'polo',
      'trouser',
      'chino',
      'blazer',
      'loafer',
      'oxford',
      'watch',
      'tote',
      'structured',
    ],
    avoid: ['running', 'sporty', 'jogger', 'cargo', 'puffer', 'cocktail'],
    dressAllowed: true,
    explanation: 'polished structure and professional ease',
  },
  interview: {
    prefer: [
      'tailored',
      'formal',
      'smart',
      'classic',
      'blazer',
      'trouser',
      'loafer',
      'oxford',
    ],
    avoid: [
      'running',
      'sporty',
      'jogger',
      'cargo',
      'denim',
      'bomber',
      'sandal',
    ],
    dressAllowed: true,
    explanation: 'clean lines and a composed first impression',
  },
  wedding: {
    prefer: [
      'elegant',
      'formal',
      'occasion',
      'satin',
      'dress',
      'tailored',
      'heel',
      'loafer',
      'clutch',
      'gold',
    ],
    avoid: ['running', 'sporty', 'jogger', 'cargo', 'puffer', 'sneaker'],
    dressAllowed: true,
    explanation: 'refined occasionwear with a celebratory finish',
  },
  dinner: {
    prefer: [
      'elegant',
      'evening',
      'smart',
      'dress',
      'tailored',
      'leather',
      'heel',
      'loafer',
      'clutch',
      'gold',
    ],
    avoid: ['running', 'sporty', 'jogger', 'cargo', 'puffer'],
    dressAllowed: true,
    explanation: 'an elevated evening silhouette',
  },
  date: {
    prefer: [
      'elegant',
      'smart casual',
      'dress',
      'polo',
      'knit',
      'leather',
      'boot',
      'heel',
      'loafer',
      'clutch',
      'crossbody',
      'chain',
    ],
    avoid: ['running', 'sporty', 'jogger', 'puffer'],
    dressAllowed: true,
    explanation: 'soft confidence with an intentional finish',
  },
  party: {
    prefer: [
      'bold',
      'evening',
      'cocktail',
      'satin',
      'leather',
      'red',
      'black',
      'heel',
      'clutch',
      'gold',
    ],
    avoid: ['running', 'jogger', 'chino', 'puffer'],
    dressAllowed: true,
    explanation: 'statement energy without losing cohesion',
  },
  casual: {
    prefer: [
      'casual',
      'relaxed',
      'essential',
      't-shirt',
      'jean',
      'chino',
      'sneaker',
      'denim',
      'cardigan',
      'crossbody',
      'tote',
      'sunglasses',
    ],
    avoid: ['formal', 'cocktail', 'satin'],
    dressAllowed: true,
    explanation: 'easy, wearable pieces that still look considered',
  },
  travel: {
    prefer: [
      'relaxed',
      'casual',
      'comfortable',
      't-shirt',
      'jogger',
      'cargo',
      'sneaker',
      'bomber',
      'cardigan',
      'crossbody',
    ],
    avoid: ['formal', 'heel', 'cocktail', 'satin'],
    dressAllowed: false,
    explanation: 'comfortable layers and practical movement',
  },
  gym: {
    prefer: [
      'sporty',
      'running',
      'jogger',
      'trainer',
      't-shirt',
      'performance',
      'athletic',
      'cap',
    ],
    avoid: [
      'formal',
      'smart',
      'tailored',
      'dress',
      'chino',
      'jean',
      'cardigan',
      'trench',
      'coat',
      'blazer',
      'leather',
      'loafer',
      'oxford',
      'heel',
      'sandal',
      'watch',
      'scarf',
      'clutch',
      'tote',
    ],
    dressAllowed: false,
    explanation: 'movement, breathability, and training comfort',
  },
  custom: {
    prefer: [],
    avoid: [],
    dressAllowed: true,
    explanation: 'the details in your personal brief',
  },
};

const moodWords: Record<Mood, string[]> = {
  simple: ['minimal', 'essential', 'classic', 'clean'],
  comfortable: ['relaxed', 'casual', 'knit', 'jogger', 'sneaker'],
  confident: ['tailored', 'smart', 'structured', 'bold', 'leather'],
  elegant: ['elegant', 'classic', 'satin', 'formal', 'gold'],
  bold: ['bold', 'red', 'printed', 'leather', 'cocktail'],
  relaxed: ['relaxed', 'casual', 'denim', 'knit', 'jogger'],
  classy: ['classic', 'tailored', 'smart', 'elegant', 'loafer', 'watch'],
  trendy: ['streetwear', 'cargo', 'bomber', 'leather', 'wide'],
};

const neutralColors = [
  'black',
  'white',
  'cream',
  'charcoal',
  'grey',
  'gray',
  'navy',
  'beige',
  'tan',
  'brown',
  'silver',
  'gold',
];
const textOf = (item: WardrobeItem) =>
  `${item.name} ${item.color} ${item.style} ${item.season} ${item.material ?? ''} ${item.fit ?? ''}`.toLowerCase();
const hasAny = (text: string, words: string[]) =>
  words.some((word) => text.includes(word));
const categoryOrder: ClothingCategory[] = [
  'dress',
  'top',
  'bottom',
  'shoes',
  'jacket',
  'accessory',
];
const isBag = (item: WardrobeItem) =>
  /\b(bag|clutch|tote|backpack|satchel|handbag|purse|duffel)\b/i.test(
    item.name,
  );

function inferCustomOccasion(custom?: {
  name: string;
  details: string;
}): OccasionId {
  if (!custom) return 'custom';
  const brief = `${custom.name} ${custom.details}`.toLowerCase();
  const matches: Array<[OccasionId, string[]]> = [
    ['gym', ['gym', 'workout', 'training', 'fitness', 'exercise', 'sport']],
    ['wedding', ['wedding', 'reception', 'ceremony']],
    ['interview', ['interview', 'assessment', 'corporate meeting']],
    ['work', ['office', 'work', 'business', 'conference', 'presentation']],
    ['party', ['party', 'club', 'birthday', 'celebration', 'concert']],
    ['dinner', ['dinner', 'restaurant', 'supper']],
    ['date', ['date', 'romantic']],
    ['travel', ['flight', 'airport', 'travel', 'road trip']],
    ['casual', ['casual', 'brunch', 'errand', 'hangout']],
  ];
  return (
    matches.find(([, keywords]) => hasAny(brief, keywords))?.[0] ?? 'custom'
  );
}

function isHardAllowed(
  item: WardrobeItem,
  occasion: OccasionId,
  weather?: WeatherContext,
) {
  if (item.availability && item.availability !== 'clean') return false;
  if (
    weather &&
    !weather.indoors &&
    weather.temperature >= 28 &&
    item.category === 'jacket' &&
    (item.warmth === 3 || /wool|puffer|winter|heavy/i.test(textOf(item)))
  )
    return false;
  if (occasion !== 'gym') return true;
  const text = textOf(item);
  if (item.category === 'dress') return false;
  if (hasAny(text, rules.gym.avoid)) return false;
  if (item.category === 'top')
    return hasAny(text, [
      't-shirt',
      'round-neck',
      'sport',
      'athletic',
      'performance',
      'tank',
      'tee',
    ]);
  if (item.category === 'bottom')
    return hasAny(text, [
      'jogger',
      'track',
      'short',
      'legging',
      'sport',
      'athletic',
      'cargo',
    ]);
  if (item.category === 'shoes')
    return hasAny(text, ['running', 'trainer', 'sneaker', 'athletic']);
  if (item.category === 'jacket')
    return hasAny(text, ['bomber', 'puffer', 'track', 'sport']);
  if (item.category === 'accessory')
    return hasAny(text, ['cap', 'sport bag', 'gym bag']);
  return false;
}

function itemScore(
  item: WardrobeItem,
  occasion: OccasionId,
  moods: Mood[],
  input?: StylingInput,
) {
  const text = textOf(item);
  const target = rules[occasion];
  let score = 50;
  if (hasAny(text, target.prefer)) score += 34;
  if (hasAny(text, target.avoid)) score -= 70;
  for (const mood of moods) {
    if (hasAny(text, moodWords[mood])) score += 7;
  }
  if (
    occasion === 'gym' &&
    hasAny(text, [
      'running',
      'sporty',
      'jogger',
      'trainer',
      'athletic',
      'performance',
    ])
  )
    score += 35;
  if (
    occasion === 'interview' &&
    hasAny(text, ['tailored', 'formal', 'blazer', 'oxford'])
  )
    score += 20;
  if (
    occasion === 'wedding' &&
    hasAny(text, ['dress', 'satin', 'formal', 'occasion'])
  )
    score += 20;
  if (input?.profileStyles?.some((style) => text.includes(style.toLowerCase())))
    score += 12;
  for (const feedback of input?.feedback?.slice(0, 80) ?? []) {
    if (
      !feedback.itemIds.includes(item.id) ||
      feedback.occasion !== (input?.occasion ?? occasion)
    )
      continue;
    score +=
      feedback.reason === 'love'
        ? 7
        : feedback.reason === 'not-my-style'
          ? -12
          : feedback.reason === 'too-formal' &&
              /formal|tailored|smart/.test(text)
            ? -8
            : feedback.reason === 'too-warm' &&
                (item.category === 'jacket' || item.warmth === 3)
              ? -10
              : 0;
  }
  if (input?.weather && !input.weather.indoors) {
    const { temperature, rain } = input.weather;
    if (temperature >= 26 && /linen|breathable|cotton|short|t-shirt/.test(text))
      score += 12;
    if (temperature <= 15 && /knit|wool|coat|boot/.test(text)) score += 14;
    if (rain && /sandal|suede/.test(text)) score -= 25;
    if (rain && /waterproof|trench|boot/.test(text)) score += 15;
  }
  if (input?.rediscover) {
    const wears =
      input.wearEvents?.filter((event) =>
        event.outfit.items.some((piece) => piece.id === item.id),
      ).length ?? 0;
    score += Math.max(0, 20 - wears * 5);
  }
  return score;
}

function colorHarmony(items: WardrobeItem[]) {
  const colors = items.map((item) => item.color.toLowerCase());
  const accents = new Set(
    colors.filter(
      (color) => !neutralColors.some((neutral) => color.includes(neutral)),
    ),
  );
  if (accents.size === 0) return 24;
  if (accents.size === 1) return 20;
  if (accents.size === 2) return 8;
  return -24;
}

function finisherCompatibilityScore(
  finisher: WardrobeItem,
  core: WardrobeItem[],
  occasion: OccasionId,
  moods: Mood[],
  input?: StylingInput,
) {
  const text = textOf(finisher);
  const hasDress = core.some((item) => item.category === 'dress');
  const dressyOccasion = ['wedding', 'dinner', 'party'].includes(occasion);
  const professionalOccasion = ['work', 'interview'].includes(occasion);

  if (!['shoes', 'jacket', 'accessory'].includes(finisher.category))
    return -10_000;
  if (!isHardAllowed(finisher, occasion, input?.weather)) return -10_000;
  if (
    dressyOccasion &&
    finisher.category === 'jacket' &&
    hasAny(text, [
      'puffer',
      'bomber',
      'denim',
      'overshirt',
      'sporty',
      'streetwear',
    ])
  )
    return -10_000;
  if (
    professionalOccasion &&
    finisher.category === 'jacket' &&
    hasAny(text, ['biker', 'bomber', 'puffer', 'sporty', 'streetwear'])
  )
    return -10_000;
  if (
    dressyOccasion &&
    finisher.category === 'accessory' &&
    hasAny(text, [
      'cap',
      'sport bag',
      'gym bag',
      'backpack',
      'sunglasses',
      'crossbody',
    ])
  )
    return -10_000;
  if (
    hasDress &&
    occasion === 'wedding' &&
    finisher.category === 'accessory' &&
    hasAny(text, ['belt', 'tote'])
  )
    return -10_000;

  const harmony = colorHarmony([...core, finisher]);
  if (harmony < 0) return -10_000;
  return itemScore(finisher, occasion, moods, input) - 40 + harmony;
}

function signature(items: WardrobeItem[]) {
  return [...items]
    .sort(
      (a, b) =>
        categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category),
    )
    .map((item) => item.id)
    .join('|');
}

function outfitScore(
  items: WardrobeItem[],
  input: StylingInput,
  effectiveOccasion: OccasionId,
) {
  const categories = new Set(items.map((item) => item.category));
  const hasDress = categories.has('dress');
  const hasSeparates = categories.has('top') && categories.has('bottom');
  if (!hasDress && !hasSeparates) return -10_000;
  if (!categories.has('shoes')) return -10_000;
  if (input.lockedItemIds?.some((id) => !items.some((item) => item.id === id)))
    return -10_000;
  if (hasDress && (categories.has('top') || categories.has('bottom')))
    return -10_000;
  if (
    effectiveOccasion === 'gym' &&
    (!hasSeparates || !categories.has('shoes'))
  )
    return -10_000;
  if (
    items.some((item) => !isHardAllowed(item, effectiveOccasion, input.weather))
  )
    return -10_000;

  const core = hasDress
    ? items.filter((item) => item.category === 'dress')
    : items.filter(
        (item) => item.category === 'top' || item.category === 'bottom',
      );
  const finishers = items.filter((item) =>
    ['shoes', 'jacket', 'accessory'].includes(item.category),
  );
  const finisherScores = finishers.map((item) =>
    finisherCompatibilityScore(
      item,
      core,
      effectiveOccasion,
      input.moods,
      input,
    ),
  );
  if (finisherScores.some((score) => score < 8)) return -10_000;
  if (colorHarmony(items) < 0) return -10_000;

  let score =
    items.reduce(
      (sum, item) =>
        sum + itemScore(item, effectiveOccasion, input.moods, input),
      0,
    ) / items.length;
  if (input.weather && !input.weather.indoors) {
    if (input.weather.temperature >= 25 && categories.has('jacket'))
      score -= 35;
    if (input.weather.temperature <= 15 && !categories.has('jacket'))
      score -= 35;
  }
  score += colorHarmony(items);
  if (categories.has('shoes')) score += 16;
  if (hasDress && rules[effectiveOccasion].dressAllowed) score += 10;
  score += finisherScores.reduce(
    (sum, finisherScore) => sum + 5 + Math.min(finisherScore, 50) * 0.18,
    0,
  );
  if (input.moods.includes('simple') && items.length > 3)
    score -= (items.length - 3) * 8;

  const currentSignature = signature(items);
  for (const previous of input.history.slice(0, 30)) {
    const previousSignature = signature(previous.items);
    if (previousSignature === currentSignature) score -= 120;
    else {
      const previousIds = new Set(previous.items.map((item) => item.id));
      score -= items.filter((item) => previousIds.has(item.id)).length * 4;
    }
  }
  return score;
}

function ranked(
  items: WardrobeItem[],
  category: ClothingCategory,
  occasion: OccasionId,
  moods: Mood[],
  limit: number,
  input: StylingInput,
) {
  const eligible = items.filter(
    (item) =>
      item.category === category &&
      isHardAllowed(item, occasion, input.weather),
  );
  const locked = eligible.filter((item) =>
    input.lockedItemIds?.includes(item.id),
  );
  return [
    ...locked,
    ...eligible
      .filter((item) => !locked.includes(item))
      .sort(
        (a, b) =>
          itemScore(b, occasion, moods, input) -
            itemScore(a, occasion, moods, input) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, limit),
  ];
}

export type SwapReview = {
  matches: boolean;
  reasons: string[];
  score: number;
  alternative?: WardrobeItem;
};

// Review the exact proposed combination, never a newly generated outfit.
// A second accessory slot (for example a bag and a watch) stays independent.
export function reviewOutfitSwap(
  input: StylingInput,
  items: WardrobeItem[],
  replacedId: string,
  replacement: WardrobeItem,
): SwapReview {
  const effectiveOccasion =
    input.occasion === 'custom'
      ? inferCustomOccasion(input.customOccasion)
      : input.occasion;
  const original = items.find((item) => item.id === replacedId);
  const others = items.filter((item) => item.id !== replacedId);
  const occasionName = input.customOccasion?.name ?? effectiveOccasion;

  const assess = (candidate: WardrobeItem): SwapReview => {
    const reasons: string[] = [];
    const next = items.map((item) =>
      item.id === replacedId ? candidate : item,
    );
    const text = textOf(candidate);
    if (!original || candidate.category !== original.category)
      reasons.push('Choose a piece from the same wardrobe category.');
    if (others.some((item) => item.id === candidate.id))
      reasons.push('This piece is already in another slot in this look.');
    if (candidate.availability && candidate.availability !== 'clean')
      reasons.push(
        'This piece is not ready to wear. Mark it clean in your wardrobe first.',
      );
    else if (!isHardAllowed(candidate, effectiveOccasion, input.weather))
      reasons.push(
        effectiveOccasion === 'gym'
          ? 'This is not a training-ready piece. Gym looks need movement-friendly clothing and athletic shoes.'
          : 'This layer is too warm for your current outdoor weather brief.',
      );
    if (
      candidate.category === 'dress' &&
      !rules[effectiveOccasion].dressAllowed
    )
      reasons.push(
        `Separates are a more practical choice for ${occasionName}.`,
      );
    if (
      hasAny(text, rules[effectiveOccasion].avoid) &&
      isHardAllowed(candidate, effectiveOccasion, input.weather)
    )
      reasons.push(
        `Its style is less suited to ${occasionName}; this brief calls for ${rules[effectiveOccasion].explanation}.`,
      );

    const core = next.filter((item) =>
      ['top', 'bottom', 'dress'].includes(item.category),
    );
    const finishers = next.filter((item) =>
      ['shoes', 'jacket', 'accessory'].includes(item.category),
    );
    const compatible = finishers.every(
      (item) =>
        finisherCompatibilityScore(
          item,
          core,
          effectiveOccasion,
          input.moods,
          input,
        ) >= 8,
    );
    if (!compatible && !reasons.length)
      reasons.push(
        'This combination does not coordinate well with the shoes, layers or accessories you are keeping.',
      );
    if (colorHarmony(next) < 0)
      reasons.push(
        'There are several competing accent colours. A neutral replacement would bring the palette together.',
      );
    const athletic = /sporty|athletic|performance|running|jogger|track/.test(
      text,
    );
    const formal = /formal|tailored|oxford|satin|cocktail/.test(text);
    if (
      !reasons.length &&
      ((athletic &&
        others.some((item) =>
          /formal|tailored|oxford|satin|cocktail/.test(textOf(item)),
        )) ||
        (formal &&
          others.some((item) =>
            /sporty|athletic|performance|running|jogger|track/.test(
              textOf(item),
            ),
          )))
    )
      reasons.push(
        'The athletic and dressy pieces pull in different directions. A similar level of formality would feel more cohesive.',
      );
    if (input.weather && !input.weather.indoors) {
      if (
        input.weather.temperature >= 25 &&
        candidate.category === 'jacket' &&
        isHardAllowed(candidate, effectiveOccasion, input.weather)
      )
        reasons.push(
          'An extra jacket may feel too warm outdoors in this weather.',
        );
      if (input.weather.rain && /sandal|suede/.test(text))
        reasons.push(
          'This material or open footwear is not ideal for the rain in your weather brief.',
        );
    }
    const matches = reasons.length === 0;
    if (matches) {
      reasons.push(
        `${candidate.name} suits the ${occasionName} brief and works with the pieces you are keeping.`,
      );
      reasons.push(
        colorHarmony(next) >= 20
          ? 'The neutral base and restrained accent colours keep the whole look cohesive.'
          : 'The accent colours remain balanced with the rest of the outfit.',
      );
      if (input.weather)
        reasons.push(
          `It also fits your ${Math.round(input.weather.temperature)}°C${input.weather.indoors ? ' indoor' : ' outdoor'} weather brief.`,
        );
    }
    return {
      matches,
      reasons,
      score:
        itemScore(candidate, effectiveOccasion, input.moods, input) +
        colorHarmony(next),
    };
  };

  const review = assess(replacement);
  if (!review.matches && original) {
    const alternative = input.wardrobe
      .filter(
        (item) =>
          item.category === original.category &&
          item.id !== replacement.id &&
          !others.some((other) => other.id === item.id),
      )
      .map((item) => ({ item, review: assess(item) }))
      .filter((entry) => entry.review.matches)
      .sort(
        (a, b) =>
          Number(a.item.id === original.id) -
            Number(b.item.id === original.id) ||
          b.review.score - a.review.score ||
          a.item.name.localeCompare(b.item.name),
      )[0];
    review.alternative = alternative?.item;
  }
  return review;
}

export function recommendOutfit(input: StylingInput) {
  const effectiveOccasion =
    input.occasion === 'custom'
      ? inferCustomOccasion(input.customOccasion)
      : input.occasion;
  const allowed = new Set(input.selectedCategories);
  const wardrobe = input.wardrobe.filter(
    (item) =>
      allowed.has(item.category) && !input.excludedItemIds?.includes(item.id),
  );
  if (
    input.lockedItemIds?.some(
      (id) =>
        !wardrobe.some(
          (item) =>
            item.id === id &&
            isHardAllowed(item, effectiveOccasion, input.weather),
        ),
    )
  )
    return null;
  const tops = ranked(
    wardrobe,
    'top',
    effectiveOccasion,
    input.moods,
    6,
    input,
  );
  const bottoms = ranked(
    wardrobe,
    'bottom',
    effectiveOccasion,
    input.moods,
    6,
    input,
  );
  const dresses = rules[effectiveOccasion].dressAllowed
    ? ranked(wardrobe, 'dress', effectiveOccasion, input.moods, 6, input)
    : [];
  const shoes = ranked(
    wardrobe,
    'shoes',
    effectiveOccasion,
    input.moods,
    5,
    input,
  );
  const jackets = ranked(
    wardrobe,
    'jacket',
    effectiveOccasion,
    input.moods,
    6,
    input,
  );
  // Rank bags independently so jewellery cannot crowd a suitable bag out of consideration.
  const bags = ranked(
    wardrobe.filter(isBag),
    'accessory',
    effectiveOccasion,
    input.moods,
    5,
    input,
  );
  const accessories = ranked(
    wardrobe.filter((item) => !isBag(item)),
    'accessory',
    effectiveOccasion,
    input.moods,
    5,
    input,
  );

  const cores: WardrobeItem[][] = [];
  for (const top of tops)
    for (const bottom of bottoms) cores.push([top, bottom]);
  for (const dress of dresses) cores.push([dress]);
  if (!cores.length) return null;

  const shoeOptions: Array<WardrobeItem | undefined> = shoes.length
    ? shoes
    : [undefined];
  let best: { items: WardrobeItem[]; score: number } | undefined;

  for (const core of cores) {
    const compatibleJackets = jackets.filter(
      (item) =>
        finisherCompatibilityScore(
          item,
          core,
          effectiveOccasion,
          input.moods,
          input,
        ) >= 8,
    );
    const compatibleBags = bags.filter(
      (item) =>
        finisherCompatibilityScore(
          item,
          core,
          effectiveOccasion,
          input.moods,
          input,
        ) >= 8,
    );
    const compatibleAccessories = accessories.filter(
      (item) =>
        finisherCompatibilityScore(
          item,
          core,
          effectiveOccasion,
          input.moods,
          input,
        ) >= 8,
    );
    const jacketOptions: Array<WardrobeItem | undefined> = [
      undefined,
      ...compatibleJackets,
    ];
    const bagOptions: Array<WardrobeItem | undefined> = [
      undefined,
      ...compatibleBags,
    ];
    const accessoryOptions: Array<WardrobeItem | undefined> = [
      undefined,
      ...compatibleAccessories,
    ];
    for (const shoe of shoeOptions) {
      for (const jacket of jacketOptions) {
        for (const bag of bagOptions) {
          for (const accessory of accessoryOptions) {
            const items = [...core, shoe, jacket, bag, accessory].filter(
              (item): item is WardrobeItem => Boolean(item),
            );
            const score = outfitScore(items, input, effectiveOccasion);
            if (
              !best ||
              score > best.score ||
              (score === best.score &&
                signature(items).localeCompare(signature(best.items)) < 0)
            )
              best = { items, score };
          }
        }
      }
    }
  }

  if (!best || best.score < -1_000) return null;

  const dress = best.items.find((item) => item.category === 'dress');
  const core = dress
    ? `${dress.name} carries the complete silhouette, so no competing top or bottom is added.`
    : `The ${best.items.find((item) => item.category === 'top')?.name} and ${best.items.find((item) => item.category === 'bottom')?.name} create a balanced foundation.`;
  const finishers = best.items
    .filter((item) => ['shoes', 'jacket', 'accessory'].includes(item.category))
    .map((item) => item.name);
  const occasionName = input.customOccasion?.name ?? effectiveOccasion;
  const customContext = input.customOccasion
    ? ` Your note—${input.customOccasion.details.trim()}—was used to set the dress code.`
    : '';
  const safety =
    effectiveOccasion === 'gym'
      ? ' Formalwear, dresses, office shoes, sandals, and non-performance layers were excluded.'
      : '';
  const weatherNote = input.weather
    ? ` Weather brief: ${Math.round(input.weather.temperature)}°C${input.weather.rain ? ', rain expected' : ''}${input.weather.indoors ? ', indoors' : ''}.`
    : '';
  const explanation = `For ${occasionName}, ${core} ${finishers.length ? `${finishers.join(', ')} complete the look.` : ''} The combination prioritizes ${rules[effectiveOccasion].explanation}.${customContext}${safety}${weatherNote}${input.feedback?.length ? ' Your feedback helped rank this look.' : ''}${input.rediscover ? ' Less-worn pieces were prioritised.' : ''}`;

  return { items: best.items, explanation, score: best.score };
}
