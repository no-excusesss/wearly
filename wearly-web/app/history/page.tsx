'use client';

import {
  CalendarDays,
  CircleCheck,
  History,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useWearly } from '@/components/app-provider';
import { PageHeader } from '@/components/page-header';
import { ItemImage } from '@/components/item-image';
import { OccasionPicker } from '@/components/occasion-picker';
import { occasions } from '@/lib/data';
import type { Outfit } from '@/lib/types';

const wornDate = (outfit: Outfit) =>
  new Date(outfit.wornAt ?? outfit.createdAt);

function calendarDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function HistoryPage() {
  const { wearEvents, wardrobe } = useWearly();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedOccasion, setSelectedOccasion] = useState('all');
  const worn = useMemo(
    () =>
      wearEvents
        .map((event) => ({
          ...event.outfit,
          id: event.id,
          wornAt: event.wornAt,
        }))
        .sort((a, b) => wornDate(b).getTime() - wornDate(a).getTime()),
    [wearEvents],
  );
  const invalidRange = Boolean(fromDate && toDate && fromDate > toDate);
  const hasFilters = Boolean(fromDate || toDate || selectedOccasion !== 'all');
  const filtered = useMemo(
    () =>
      worn.filter((outfit) => {
        if (invalidRange) return false;
        const date = calendarDay(wornDate(outfit));
        if (fromDate && date < fromDate) return false;
        if (toDate && date > toDate) return false;
        if (selectedOccasion.startsWith('custom:'))
          return (
            outfit.occasion === 'custom' &&
            outfit.customOccasion?.name === selectedOccasion.slice(7)
          );
        return (
          selectedOccasion === 'all' || outfit.occasion === selectedOccasion
        );
      }),
    [worn, fromDate, toDate, selectedOccasion, invalidRange],
  );
  const customOccasions = useMemo(
    () =>
      [
        ...new Set(
          worn
            .filter(
              (outfit) =>
                outfit.occasion === 'custom' && outfit.customOccasion?.name,
            )
            .map((outfit) => outfit.customOccasion!.name),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [worn],
  );
  const occasionOptions = useMemo(
    () => [
      {
        value: 'all',
        label: 'All occasions',
        tone: 'Every look in your history',
        number: 'All',
      },
      ...occasions.map((occasion, index) => ({
        value: occasion.id,
        label:
          occasion.id === 'custom' ? 'All custom occasions' : occasion.label,
        tone: occasion.tone,
        number: String(index + 1).padStart(2, '0'),
      })),
      ...customOccasions.map((name, index) => ({
        value: `custom:${name}`,
        label: name,
        tone: 'Your custom occasion',
        number: String(index + 11).padStart(2, '0'),
      })),
    ],
    [customOccasions],
  );
  const stats = useMemo(() => {
    const items = filtered.flatMap((outfit) => outfit.items);
    const usedIds = new Set(items.map((item) => item.id));
    const colorCounts = items.reduce<Record<string, number>>(
      (counts, item) => ({
        ...counts,
        [item.color]: (counts[item.color] ?? 0) + 1,
      }),
      {},
    );
    const favoriteColor =
      Object.entries(colorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    const usedWardrobeItems = wardrobe.filter((item) =>
      usedIds.has(item.id),
    ).length;
    return {
      pieces: usedIds.size,
      favoriteColor,
      wardrobeInUse: wardrobe.length
        ? Math.round((usedWardrobeItems / wardrobe.length) * 100)
        : 0,
    };
  }, [filtered, wardrobe]);
  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setSelectedOccasion('all');
  };

  return (
    <div className="page history-page">
      <PageHeader
        eyebrow="Style journal"
        title="Your wardrobe history"
        copy="The looks you actually wore, all in one place. Find a favourite by date or occasion."
      />

      <section
        className="history-filters panel"
        aria-label="Filter wardrobe history"
      >
        <div className="history-filter-heading">
          <h2>
            <SlidersHorizontal size={18} /> Filter your looks
          </h2>
          <button
            className="history-clear"
            disabled={!hasFilters}
            onClick={resetFilters}
            type="button"
          >
            <X size={16} /> Clear filters
          </button>
        </div>
        <div className="history-filter-fields">
          <label className="history-filter-field">
            <span>From date</span>
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              max={toDate || undefined}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? 'history-date-error' : undefined}
            />
          </label>
          <label className="history-filter-field">
            <span>To date</span>
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              min={fromDate || undefined}
              aria-invalid={invalidRange}
              aria-describedby={invalidRange ? 'history-date-error' : undefined}
            />
          </label>
          <div className="history-filter-field history-occasion-field">
            <span id="history-occasion-label">Occasion</span>
            <OccasionPicker
              value={selectedOccasion}
              options={occasionOptions}
              onChange={setSelectedOccasion}
            />
          </div>
        </div>
        {invalidRange ? (
          <p
            className="history-date-error"
            id="history-date-error"
            role="alert"
          >
            Choose an end date on or after the start date.
          </p>
        ) : (
          <p className="history-filter-help">
            <CalendarDays size={15} />{' '}
            {hasFilters
              ? 'Dates include both the start and end day.'
              : 'Showing all dates and occasions.'}
          </p>
        )}
      </section>

      <section className="insight-grid" aria-label="History totals">
        <article className="insight-card dark">
          <span className="insight-icon">
            <Sparkles size={20} />
          </span>
          <strong>{filtered.length}</strong>
          <p>looks worn</p>
          <small>{hasFilters ? 'Matching your filters' : 'All time'}</small>
        </article>
        <article className="insight-card">
          <span className="insight-icon">
            <Star size={20} />
          </span>
          <strong>{stats.pieces}</strong>
          <p>pieces in rotation</p>
          <small>Across these looks</small>
        </article>
        <article className="insight-card">
          <span className="insight-icon">
            <Palette size={20} />
          </span>
          <strong className="insight-word">{stats.favoriteColor}</strong>
          <p>most-worn colour</p>
          <small>Across these looks</small>
        </article>
        <article className="insight-card accent">
          <span className="insight-icon">
            <CircleCheck size={20} />
          </span>
          <strong>{stats.wardrobeInUse}%</strong>
          <p>wardrobe in use</p>
          <small>From these looks</small>
        </article>
      </section>

      <div className="collection-heading">
        <h2>{hasFilters ? 'Matching looks' : 'Your looks'}</h2>
        <span role="status" aria-live="polite">
          {filtered.length} of {worn.length}{' '}
          {worn.length === 1 ? 'look' : 'looks'}
        </span>
      </div>
      {filtered.length > 0 ? (
        <section className="timeline" aria-label="Worn outfit history">
          {filtered.map((outfit) => {
            const date = wornDate(outfit);
            const occasion = occasions.find(
              (entry) => entry.id === outfit.occasion,
            );
            return (
              <article className="timeline-row" key={outfit.id}>
                <time className="timeline-date" dateTime={date.toISOString()}>
                  <strong>
                    {new Intl.DateTimeFormat('en', { day: '2-digit' }).format(
                      date,
                    )}
                  </strong>
                  <span>
                    {new Intl.DateTimeFormat('en', {
                      month: 'short',
                      year: 'numeric',
                    }).format(date)}
                  </span>
                </time>
                <div className="timeline-line" aria-hidden="true">
                  <span />
                </div>
                <div className="history-look panel">
                  <div className="history-images">
                    {outfit.items.map((item) => (
                      <div key={item.id}>
                        <ItemImage item={item} sizes="110px" />
                      </div>
                    ))}
                  </div>
                  <div className="history-copy">
                    <p className="eyebrow">
                      {outfit.customOccasion?.name ?? occasion?.label} ·{' '}
                      {outfit.moods.join(' · ')}
                    </p>
                    <h3>{outfit.customOccasion?.name ?? occasion?.tone}</h3>
                    <p>{outfit.items.map((item) => item.name).join(' + ')}</p>
                    <small>
                      {new Intl.DateTimeFormat('en', {
                        weekday: 'long',
                        hour: 'numeric',
                        minute: '2-digit',
                      }).format(date)}{' '}
                      · {outfit.items.length}{' '}
                      {outfit.items.length === 1 ? 'piece' : 'pieces'}
                    </small>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="history-empty panel">
          <span className="history-empty-icon">
            <History size={28} />
          </span>
          <h2>
            {worn.length
              ? 'No looks match these filters'
              : 'Your history starts with your first look'}
          </h2>
          <p>
            {worn.length
              ? 'Try a different date range or occasion to find what you wore.'
              : 'Choose “Wear this look” in the styling studio and it will appear here.'}
          </p>
          {worn.length ? (
            <button className="button button-dark" onClick={resetFilters}>
              Clear filters
            </button>
          ) : (
            <Link className="button button-dark" href="/studio">
              <Sparkles size={17} /> Open styling studio
            </Link>
          )}
        </section>
      )}
    </div>
  );
}
