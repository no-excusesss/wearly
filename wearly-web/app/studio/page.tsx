'use client';

import Link from 'next/link';
import {
  Check,
  ChevronDown,
  Heart,
  RefreshCw,
  Shirt,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Chip } from '@/components/chips';
import { useWearly } from '@/components/app-provider';
import { ItemImage } from '@/components/item-image';
import { OccasionPicker } from '@/components/occasion-picker';
import { StudioStage } from '@/components/studio-stage';
import { ProfileAvatar } from '@/components/profile-avatar';
import { WeatherControls } from '@/components/weather-controls';
import { OutfitSwapPicker } from '@/components/outfit-swap-picker';
import { outfitMatchesGender } from '@/lib/gender';
import { categories, moods, occasions } from '@/lib/data';
import { recommendOutfit } from '@/lib/stylist';
import type {
  ClothingCategory,
  Mood,
  Outfit,
  WeatherContext,
} from '@/lib/types';

export default function StudioPage() {
  const {
    profile,
    wardrobe,
    outfits,
    library,
    wearEvents,
    generateOutfit,
    createOutfitVariant,
    saveOutfit,
    wearOutfit,
    giveFeedback,
  } = useWearly();
  const [occasionIndex, setOccasionIndex] = useState(0);
  const [selectedMoods, setSelectedMoods] = useState<Mood[]>(['confident']);
  const [selectedCategories, setSelectedCategories] = useState<
    ClothingCategory[]
  >(categories.map((entry) => entry.id));
  const [customName, setCustomName] = useState('');
  const [customDetails, setCustomDetails] = useState('');
  const [result, setResult] = useState<Outfit | null>(null);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [weather, setWeather] = useState<WeatherContext>();
  const [rediscover, setRediscover] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const [swapNotice, setSwapNotice] = useState('');
  useEffect(() => {
    setResult(null);
    setLockedIds((ids) =>
      ids.filter((id) => wardrobe.some((item) => item.id === id)),
    );
  }, [profile.id, profile.gender]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const itemId = params.get('item');
    if (itemId && wardrobe.some((item) => item.id === itemId)) setLockedIds([itemId]);
    if (params.get('rediscover') === 'true') setRediscover(true);
    if (profile.moods.length) setSelectedMoods(profile.moods);
  }, []);
  const currentOccasion = occasions[occasionIndex];
  const isCustom = currentOccasion.id === 'custom';
  const customIncomplete =
    isCustom && (!customName.trim() || !customDetails.trim());
  const occasionLabel =
    isCustom && customName.trim() ? customName.trim() : currentOccasion.label;

  const availableCount = useMemo(
    () =>
      wardrobe.filter((item) => selectedCategories.includes(item.category))
        .length,
    [selectedCategories, wardrobe],
  );
  const availableCategories = useMemo(() => {
    const available = wardrobe.filter(
      (item) =>
        selectedCategories.includes(item.category) &&
        (!item.availability || item.availability === 'clean'),
    );
    const has = (category: ClothingCategory) =>
      available.some((item) => item.category === category);
    return { has };
  }, [selectedCategories, wardrobe]);
  const canBuildCompleteLook =
    currentOccasion.id === 'gym'
      ? availableCategories.has('top') &&
        availableCategories.has('bottom') &&
        availableCategories.has('shoes')
      : availableCategories.has('shoes') &&
        (availableCategories.has('dress') ||
          (availableCategories.has('top') &&
            availableCategories.has('bottom')));

  const customOccasion =
    isCustom && customName.trim() && customDetails.trim()
      ? { name: customName.trim(), details: customDetails.trim() }
      : undefined;
  const previewItems = useMemo(
    () =>
      recommendOutfit({
        occasion: currentOccasion.id,
        moods: selectedMoods,
        wardrobe,
        selectedCategories,
        history: outfits,
        customOccasion,
        lockedItemIds: lockedIds,
        weather,
        rediscover,
        profileStyles: profile.styles,
        feedback: library.feedback,
        wearEvents,
      })?.items ?? [],
    [
      currentOccasion.id,
      customName,
      customDetails,
      outfits,
      selectedCategories,
      selectedMoods,
      wardrobe,
      lockedIds,
      weather,
      rediscover,
      profile.styles,
      library.feedback,
      wearEvents,
    ],
  );

  const displayedItems =
    result && outfitMatchesGender(result, profile.gender)
      ? result.items
      : previewItems;

  const selectOccasion = (index: number) => {
    setOccasionIndex(index);
    setCategoryMenuOpen(false);
    setResult(null);
  };

  const move = (step: number) => {
    selectOccasion(
      (occasionIndex + step + occasions.length) % occasions.length,
    );
  };

  const toggleMood = (mood: Mood) => {
    setSelectedMoods((current) =>
      current.includes(mood)
        ? current.filter((entry) => entry !== mood)
        : [...current, mood],
    );
    setResult(null);
  };

  const toggleCategory = (category: ClothingCategory) => {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((entry) => entry !== category)
        : [...current, category],
    );
    setResult(null);
  };

  const toggleAllCategories = () => {
    setSelectedCategories((current) =>
      current.length === categories.length
        ? []
        : categories.map((entry) => entry.id),
    );
    setResult(null);
  };

  const styleMe = () => {
    if (
      !selectedMoods.length ||
      !selectedCategories.length ||
      !canBuildCompleteLook ||
      customIncomplete
    )
      return;
    setResult(generateOutfit(
      currentOccasion.id, selectedMoods, selectedCategories, customOccasion,
      { lockedItemIds: lockedIds, weather, rediscover },
    ));
    setSwapNotice('');
    requestAnimationFrame(() => {
      const resultSection = document.getElementById('styled-result');
      resultSection?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
      resultSection?.focus({ preventScroll: true });
    });
  };

  return (
    <div className="page studio-page">
      <header className="studio-intro">
        <div>
          <p className="eyebrow"><Sparkles size={16} /> YOUR PERSONAL STYLE SPACE</p>
          <h1>Same wardrobe.<br /><span>New energy.</span></h1>
          <p>Good outfits start with what you already own.</p>
          <a className="button button-light studio-jump" href="#style-controls"><WandSparkles size={17} /> Set the vibe</a>
        </div>
        <Link className="studio-profile" href="/profile"><ProfileAvatar /><span>Hey, {profile.name.split(' ')[0]}<small>Make it feel like you.</small></span></Link>
      </header>
      <section className="fitting-room panel" aria-label="Personal styling studio">
        <div className="fitting-room-workspace">
          <div className="fitting-room-visual">
            <StudioStage items={displayedItems} gender={profile.gender} occasion={currentOccasion.id} occasionLabel={occasionLabel} generated={Boolean(result)} onPrevious={() => move(-1)} onNext={() => move(1)} />
          </div>
          <aside className="fit-controls" id="style-controls" tabIndex={-1} aria-label="Styling form">
            <div className="studio-control-scroll" role="region" aria-label="Outfit preferences" tabIndex={0}>
            <div className="fit-controls-heading">
              <div>
                <p>LET&rsquo;S PUT IT TOGETHER</p>
                <h2>What&rsquo;s the vibe?</h2>
              </div>

            </div>

            <div className="fit-form-field">
              <span className="occasion-picker-label">Occasion</span>
              <OccasionPicker
                value={currentOccasion.id}
                options={occasions.map((occasion, index) => ({
                  value: occasion.id,
                  label: occasion.label,
                  tone: occasion.tone,
                  number: String(index + 1).padStart(2, '0'),
                }))}
                onChange={(value) =>
                  selectOccasion(
                    occasions.findIndex((occasion) => occasion.id === value),
                  )
                }
                inline
              />
              <p>{currentOccasion.description}</p>
            </div>

            {isCustom && (
              <div className="custom-form-card">
                <label className="fit-input-label">
                  <span>Occasion name</span>
                  <input
                    value={customName}
                    onChange={(event) => {
                      setCustomName(event.target.value);
                      setResult(null);
                    }}
                    placeholder="e.g. Rooftop launch"
                    maxLength={60}
                  />
                </label>
                <label className="fit-input-label">
                  <span>Occasion details</span>
                  <textarea
                    value={customDetails}
                    onChange={(event) => {
                      setCustomDetails(event.target.value);
                      setResult(null);
                    }}
                    placeholder="Tell us about the venue, time, weather, dress code and activities..."
                    maxLength={280}
                    rows={4}
                  />
                </label>
              </div>
            )}

            <div className="fit-form-field">
              <div className="fit-control-label">
                <label>How should it feel?</label>
                <span>Select one or more</span>
              </div>
              <div className="chip-group studio-chips">
                {moods.map((mood) => (
                  <Chip
                    key={mood.id}
                    selected={selectedMoods.includes(mood.id)}
                    onClick={() => toggleMood(mood.id)}
                  >
                    {mood.label}
                  </Chip>
                ))}
              </div>
            </div>

            <details className="studio-options" open={lockedIds.length > 0 || undefined}>
              <summary><span>Fine-tune your look<small>Pieces, weather & rediscovery</small></span><ChevronDown size={18} /></summary>
              <div className="studio-options-content">
            <div className="fit-form-field">
              <div className="fit-control-label">
                <label>Choose wardrobe sections</label>
                <span>{availableCount} pieces available</span>
              </div>
              <div className="wardrobe-picker">
                <button
                  aria-expanded={categoryMenuOpen}
                  aria-haspopup="listbox"
                  aria-label="Wardrobe sections"
                  className="wardrobe-picker-trigger"
                  onClick={() => setCategoryMenuOpen((open) => !open)}
                  type="button"
                >
                  <span className="wardrobe-picker-icon">
                    <Shirt size={18} />
                  </span>
                  <span className="wardrobe-picker-copy">
                    <strong>
                      {selectedCategories.length === categories.length
                        ? 'Entire wardrobe'
                        : `${selectedCategories.length} of ${categories.length} sections`}
                    </strong>
                    <small>
                      {selectedCategories.length
                        ? selectedCategories
                            .map(
                              (id) =>
                                categories.find((entry) => entry.id === id)
                                  ?.label,
                            )
                            .join(', ')
                        : 'Choose at least one section'}
                    </small>
                  </span>
                  <ChevronDown
                    className={categoryMenuOpen ? 'open' : ''}
                    size={20}
                  />
                </button>
                {categoryMenuOpen && (
                  <div
                    aria-label="Choose wardrobe sections"
                    aria-multiselectable="true"
                    className="wardrobe-picker-menu"
                    role="listbox"
                  >
                    <button
                      aria-selected={
                        selectedCategories.length === categories.length
                      }
                      className="wardrobe-all-option"
                      onClick={toggleAllCategories}
                      role="option"
                      type="button"
                    >
                      <span>
                        <Shirt size={17} /> Use my entire wardrobe
                      </span>
                      <span className="selection-check">
                        {selectedCategories.length === categories.length && (
                          <Check size={14} />
                        )}
                      </span>
                    </button>
                    {categories.map((category) => (
                      <button
                        aria-selected={selectedCategories.includes(category.id)}
                        key={category.id}
                        onClick={() => toggleCategory(category.id)}
                        role="option"
                        type="button"
                      >
                        <span>{category.label}</span>
                        <span className="selection-check">
                          {selectedCategories.includes(category.id) && (
                            <Check size={14} />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="selection-summary selection-summary-compact">
              <div>
                <span>Occasion</span>
                <strong>{occasionLabel}</strong>
              </div>
              <div>
                <span>Look</span>
                <strong>
                  {canBuildCompleteLook ? 'Ready' : 'Needs pieces'}
                </strong>
              </div>
            </div>

            <details className="feature-details" open={lockedIds.length > 0}>
              <summary>
                Style around a piece{' '}
                <span>
                  {lockedIds.length ? `${lockedIds.length} locked` : 'Optional'}
                </span>
              </summary>
              <label className="field">
                <span>Keep this in the outfit</span>
                <select
                  aria-label="Lock a wardrobe item"
                  value=""
                  onChange={(event) => {
                    if (event.target.value)
                      setLockedIds((ids) => [
                        ...new Set([...ids, event.target.value]),
                      ]);
                    setResult(null);
                  }}
                >
                  <option value="">Choose a clean piece…</option>
                  {wardrobe
                    .filter(
                      (item) =>
                        (!item.availability || item.availability === 'clean') &&
                        !lockedIds.includes(item.id),
                    )
                    .map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="chip-group">
                {lockedIds.map((id) => (
                  <button
                    className="chip selected"
                    key={id}
                    onClick={() => {
                      setLockedIds((ids) =>
                        ids.filter((entry) => entry !== id),
                      );
                      setResult(null);
                    }}
                  >
                    {wardrobe.find((item) => item.id === id)?.name ??
                      'Missing piece'}{' '}
                    ×
                  </button>
                ))}
              </div>
              <p className="helper-text">
                Locked pieces must suit the occasion and selected sections.
              </p>
            </details>
            <WeatherControls
              value={weather}
              onChange={(next) => {
                setWeather(next);
                setResult(null);
              }}
            />
            <label className="check-field rediscover-toggle">
              <input
                type="checkbox"
                checked={rediscover}
                onChange={(event) => {
                  setRediscover(event.target.checked);
                  setResult(null);
                }}
              />{' '}
              Rediscover my less-worn pieces
            </label>

              </div>
            </details>
            </div>
            <div className="studio-build-action">
              {(!selectedMoods.length || !selectedCategories.length || !canBuildCompleteLook || customIncomplete) && (
                <p className="studio-validation" role="status">
                  {!selectedMoods.length ? 'Choose at least one mood to start.' : customIncomplete ? 'Add your occasion name and details.' : !selectedCategories.length ? 'Choose wardrobe sections under Fine-tune your look.' : 'Add available shoes and a dress, or a top and bottom, to complete your look.'}
                </p>
              )}
            <button
              aria-label="Style my outfit"
              className="button button-accent style-button"
              disabled={
                !selectedMoods.length ||
                !selectedCategories.length ||
                !canBuildCompleteLook ||
                customIncomplete
              }
              onClick={styleMe}
            >
              <WandSparkles size={21} /> Style my outfit
            </button>
            <p className="studio-action-note">Your clothes. A fresh combination.</p>
            </div>
          </aside>
        </div>
      </section>

      {result && outfitMatchesGender(result, profile.gender) && (
        <section
          className="result-panel panel"
          id="styled-result"
          tabIndex={-1}
          aria-labelledby="result-title"
        >
          <header className="result-header">
            <div className="result-copy">
              <p className="eyebrow">
                <Sparkles size={16} /> Styled from your wardrobe
              </p>
              <h2 id="result-title">
                Your{' '}
                <em>
                  {result.customOccasion?.name ??
                    currentOccasion.label.toLowerCase()}
                </em>{' '}
                look.
              </h2>
            </div>
            <div className="result-meta">
              <span className="result-piece-count">
                <Shirt size={16} />{' '}
                {result.items.length
                  ? `${result.items.length} pieces · One complete look`
                  : 'No suitable complete look yet'}
              </span>
              <div className="result-moods">
                {result.moods.map((mood) => (
                  <span key={mood}>{mood}</span>
                ))}
              </div>
            </div>
          </header>
          <div
            className={`result-images result-pieces-${result.items.length}`}
            aria-label="Every piece in your suggested outfit"
          >
            {!result.items.length && (
              <p className="feature-notice" role="status">
                {result.explanation}
              </p>
            )}
            {result.items.map((item, index) => (
              <figure
                className="result-image"
                key={item.id}
                data-category={item.category}
              >
                <div className="result-item-visual">
                  <ItemImage
                    item={item}
                    sizes="(max-width: 640px) 42vw, 260px"
                  />
                </div>
                <figcaption>
                  <div className="result-piece-category">
                    <small>
                      {item.category === 'accessory' &&
                      /\b(bag|clutch|tote|backpack|handbag|purse)\b/i.test(
                        item.name,
                      )
                        ? 'Bag'
                        : categories.find(
                            (category) => category.id === item.category,
                          )?.label}
                    </small>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <strong>{item.name}</strong>
                  <p>
                    {item.color} · {item.style}
                  </p>
                  <div className="piece-tools">
                    <OutfitSwapPicker
                      item={item}
                      items={result.items}
                      input={{
                        wardrobe,
                        occasion: result.occasion,
                        moods: result.moods,
                        selectedCategories,
                        history: outfits,
                        customOccasion: result.customOccasion,
                        weather,
                        profileStyles: profile.styles,
                      }}
                      disabled={lockedIds.includes(item.id)}
                      onConfirm={(replacement, review, matches) => {
                        if (replacement.id === item.id) {
                          setSwapNotice(
                            `${item.name} kept. Your original look is unchanged.`,
                          );
                          return;
                        }
                        const items = result.items.map((piece) =>
                          piece.id === item.id ? replacement : piece,
                        );
                        setResult(
                          createOutfitVariant(
                            result,
                            items,
                            `For ${result.customOccasion?.name ?? result.occasion}, you chose ${replacement.name} in place of ${item.name}. ${matches ? review : `Styling note: ${review} You preferred to keep this choice.`} The other pieces are unchanged.`,
                          ),
                        );
                        setSwapNotice(
                          `${replacement.name} selected. ${matches ? 'A good match — the rest of your look stays.' : 'Your preference is kept, with the styling note below.'}`,
                        );
                        setFeedbackNotice('');
                      }}
                    />
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
          <footer className="result-footer">
            <div className="result-note">
              <h3>
                <Sparkles size={17} /> Why it works
              </h3>
              <p>{result.explanation}</p>
              {result.customOccasion && (
                <p className="result-brief">
                  <strong>{result.customOccasion.name}</strong> —{' '}
                  {result.customOccasion.details}
                </p>
              )}
            </div>
            <div className="result-actions">
              {!!result.items.length && <Link className="button button-light" href={`/planner?outfit=${encodeURIComponent(result.id)}`}>Plan this look</Link>}
              <button
                disabled={!result.items.length}
                className="button button-dark"
                onClick={() => {
                  wearOutfit(result.id);
                  setResult({ ...result, status: 'worn' });
                }}
              >
                <Check size={18} />{' '}
                {result.status === 'worn' ? 'Wear again' : 'Wear this look'}
              </button>
              <button
                disabled={!result.items.length}
                className={`button button-light ${result.saved ? 'is-saved' : ''}`}
                onClick={() => {
                  saveOutfit(result.id);
                  setResult({ ...result, saved: !result.saved });
                }}
              >
                <Heart
                  size={18}
                  fill={result.saved ? 'currentColor' : 'none'}
                />{' '}
                {result.saved ? 'Saved' : 'Save look'}
              </button>
              <button
                className="button result-retry"
                aria-label="Try another look"
                onClick={styleMe}
              >
                <RefreshCw size={17} /> Try
                another
              </button>
            </div>
          </footer>
          {swapNotice && (
            <p className="feature-notice" role="status">
              {swapNotice}
            </p>
          )}
          {!!result.items.length && (
            <div className="feedback-bar">
              <div>
                <strong>Make your next look more you.</strong>
                <p>Feedback tunes future suggestions for this occasion.</p>
              </div>
              <div className="chip-group">
                {(
                  [
                    ['love', 'Love this'],
                    ['not-my-style', 'Not my style'],
                    ['too-formal', 'Too formal'],
                    ['too-warm', 'Too warm'],
                  ] as const
                ).map(([reason, label]) => (
                  <button
                    className="chip"
                    key={reason}
                    onClick={() => {
                      giveFeedback(result, reason);
                      setFeedbackNotice(`${label} — feedback saved.`);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {feedbackNotice && <span role="status">{feedbackNotice}</span>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
