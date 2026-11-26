'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Luggage, Plus, Trash2, Download } from 'lucide-react';
import { useWearly } from '@/components/app-provider';
import { PageHeader } from '@/components/page-header';
import { ItemImage } from '@/components/item-image';
import { OccasionPicker } from '@/components/occasion-picker';
import { categories, occasions } from '@/lib/data';
import {
  downloadCalendar,
  downloadText,
  localDay,
  tripDays,
} from '@/lib/calendar';
import type { OccasionId } from '@/lib/types';

export default function PlannerPage() {
  const {
    library,
    outfits,
    plans: visiblePlans,
    profile,
    addPlan,
    deletePlan,
    addTrip,
    updateTrip,
    deleteTrip,
    generateOutfit,
  } = useWearly();
  const [date, setDate] = useState(localDay());
  const [occasion, setOccasion] = useState<OccasionId>('casual');
  const [filter, setFilter] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedOutfit, setSelectedOutfit] = useState('');
  const requestedOutfitApplied = useRef(false);
  useEffect(() => {
    if (requestedOutfitApplied.current) return;
    const requestedId = new URLSearchParams(window.location.search).get('outfit');
    if (requestedId && outfits.some(outfit => outfit.id === requestedId && outfit.items.length)) {
      setSelectedOutfit(requestedId);
      requestedOutfitApplied.current = true;
    }
  }, [outfits]);
  const plans = visiblePlans
    .filter((plan) => !filter || plan.date === filter)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const outfit = outfits.find((entry) => entry.id === data.get('outfit'));
    if (!outfit) {
      setNotice('Create an outfit in the studio first.');
      return;
    }
    addPlan({
      date,
      time: String(data.get('time')),
      title: String(data.get('title')).trim(),
      outfitId: outfit.id,
      occasion: outfit.occasion,
      notes: String(data.get('notes')).trim(),
      tripId: String(data.get('trip')) || undefined,
    });
    setNotice('Outfit added to your calendar.');
    event.currentTarget.reset();
    setSelectedOutfit('');
  }
  function createTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const startDate = String(data.get('start'));
    const endDate = String(data.get('end'));
    const days = tripDays(startDate, endDate);
    if (!days.length || days.at(-1) !== endDate) {
      setNotice('Choose a valid trip of up to 31 days.');
      return;
    }
    const id = addTrip({
      name: String(data.get('name')).trim(),
      startDate,
      endDate,
      notes: String(data.get('notes')).trim(),
      packedItemIds: [],
    });
    if (data.get('capsule')) {
      const look = generateOutfit(
        occasion,
        profile.moods.length ? profile.moods : ['comfortable'],
        categories.map((entry) => entry.id),
      );
      if (!look.items.length) {
        setNotice(
          'Trip saved, but no complete outfit fits this brief. Add suitable clean pieces, then schedule your looks.',
        );
        return;
      }
      for (const day of days)
        addPlan({
          date: day,
          time: '08:00',
          title: `${String(data.get('name'))} · ${occasion}`,
          outfitId: look.id,
          occasion,
          notes:
            'Reusable capsule base. Change daily looks in the studio and schedule alternatives.',
          tripId: id,
        });
    }
    setNotice('Trip saved. Your packing list is built from its planned looks.');
    event.currentTarget.reset();
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow="Make room for what’s next"
        title="Your days, thoughtfully dressed."
        copy="Plan a look. Build a capsule. Leave the last-minute guessing behind."
        action={
          <button
            className="button button-light"
            disabled={!visiblePlans.length}
            onClick={() => downloadCalendar(visiblePlans)}
          >
            <Download size={18} /> Export calendar
          </button>
        }
      />
      <div className="feature-route-links">
        <Link href="/insights">Wardrobe insights ↗</Link>
        <Link href="/saved">Choose from saved looks ↗</Link>
      </div>
      {notice && (
        <p className="feature-notice" role="status">
          {notice}
        </p>
      )}
      <div className="planning-layout">
        <section className="feature-panel panel">
          <p className="eyebrow">
            <CalendarDays size={17} /> A little preparation
          </p>
          <h2>Schedule a look</h2>
          <form onSubmit={schedule} className="stack-form">
            <label className="field">
              <span>What’s on?</span>
              <input
                name="title"
                required
                placeholder="e.g. Monday client meeting"
                maxLength={100}
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={date}
                  required
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Time</span>
                <input type="time" name="time" required defaultValue="08:00" />
              </label>
            </div>
            <label className="field">
              <span>Your outfit</span>
              <select
                aria-label="Your outfit"
                name="outfit"
                required
                value={selectedOutfit}
                onChange={event => setSelectedOutfit(event.target.value)}
              >
                <option value="" disabled>
                  Choose a studio look
                </option>
                {outfits
                  .filter((outfit) => outfit.items.length)
                  .map((outfit) => (
                    <option key={outfit.id} value={outfit.id}>
                      {outfit.saved ? '★ ' : ''}
                      {outfit.customOccasion?.name ?? outfit.occasion} ·{' '}
                      {outfit.items.map((item) => item.name).join(' + ')}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span>Trip (optional)</span>
              <select aria-label="Trip (optional)" name="trip">
                <option value="">Not part of a trip</option>
                {library.trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea
                name="notes"
                maxLength={500}
                rows={2}
                placeholder="Venue, dress code, anything to remember…"
              />
            </label>
            <button className="button button-dark" disabled={!outfits.length}>
              <Plus size={18} /> Schedule outfit
            </button>
            {!outfits.length && (
              <Link className="text-action" href="/studio">
                Create your first look in the studio ↗
              </Link>
            )}
          </form>
        </section>
        <section className="feature-panel panel">
          <p className="eyebrow">
            <Luggage size={17} /> Pack with intention
          </p>
          <h2>Create a trip</h2>
          <form onSubmit={createTrip} className="stack-form">
            <label className="field">
              <span>Trip name</span>
              <input
                name="name"
                required
                maxLength={100}
                placeholder="e.g. A weekend in Abuja"
              />
            </label>
            <div className="form-grid">
              <label className="field">
                <span>Departure</span>
                <input
                  type="date"
                  name="start"
                  required
                  defaultValue={localDay()}
                />
              </label>
              <label className="field">
                <span>Return</span>
                <input
                  type="date"
                  name="end"
                  required
                  defaultValue={localDay()}
                />
              </label>
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea
                name="notes"
                rows={2}
                maxLength={500}
                placeholder="Activities, weather or luggage limits…"
              />
            </label>
            <OccasionPicker
              value={occasion}
              options={occasions
                .filter((entry) => entry.id !== 'custom')
                .map((entry) => ({
                  value: entry.id,
                  label: entry.label,
                  tone: entry.tone,
                }))}
              onChange={(value) => setOccasion(value as OccasionId)}
            />
            <label className="check-field">
              <input type="checkbox" name="capsule" defaultChecked /> Build a
              reusable capsule base for every day
            </label>
            <p className="helper-text">
              Starts with one complete, reusable look for your chosen occasion.
              Add other occasion looks to the trip below; the packing list
              combines them without duplicates.
            </p>
            <button className="button button-accent">
              <Plus size={18} /> Create trip
            </button>
          </form>
        </section>
      </div>
      <div className="collection-heading">
        <h2>On your calendar</h2>
        <label className="field">
          <span>Filter date</span>
          <input
            aria-label="Planner date filter"
            type="date"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
        {filter && (
          <button className="text-action" onClick={() => setFilter('')}>
            All dates
          </button>
        )}
      </div>
      <section className="plan-list">
        {plans.map((plan) => {
          const look = outfits.find((outfit) => outfit.id === plan.outfitId);
          return (
            <article className="plan-card panel" key={plan.id}>
              <time dateTime={`${plan.date}T${plan.time}`}>
                {new Date(`${plan.date}T12:00:00`).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric', weekday: 'short' },
                )}
                <span>{plan.time}</span>
              </time>
              <div className="plan-copy">
                <p className="eyebrow">{plan.occasion}</p>
                <h3>{plan.title}</h3>
                <p>{plan.notes}</p>
                {!look && <p>This look is no longer available.</p>}
              </div>
              <div className="plan-thumbnails">
                {look?.items.map((item) => (
                  <div key={item.id}>
                    <ItemImage item={item} sizes="64px" />
                  </div>
                ))}
              </div>
              <button
                className="icon-button"
                aria-label={`Delete plan ${plan.title}`}
                onClick={() => deletePlan(plan.id)}
              >
                <Trash2 size={18} />
              </button>
            </article>
          );
        })}
        {!plans.length && (
          <p className="feature-panel panel helper-text">
            No planned looks for this selection. Your next well-dressed day
            starts above.
          </p>
        )}
      </section>
      <div className="collection-heading">
        <h2>Trips & packing lists</h2>
        <span>{library.trips.length} trips</span>
      </div>
      <div className="trip-grid">
        {library.trips.map((trip) => {
          const tripPlans = visiblePlans.filter(
            (plan) => plan.tripId === trip.id,
          );
          const pieces = [
            ...new Map(
              tripPlans
                .flatMap(
                  (plan) =>
                    outfits.find((outfit) => outfit.id === plan.outfitId)
                      ?.items ?? [],
                )
                .map((item) => [item.id, item]),
            ).values(),
          ];
          return (
            <article className="feature-panel panel" key={trip.id}>
              <div className="section-label">
                <p className="eyebrow">
                  {trip.startDate} — {trip.endDate}
                </p>
                <button
                  className="icon-button"
                  aria-label={`Delete trip ${trip.name}`}
                  onClick={() => {
                    if (confirm('Delete this trip and its calendar plans?'))
                      deleteTrip(trip.id);
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <h2>{trip.name}</h2>
              <p>{trip.notes}</p>
              <p className="helper-text">
                {tripPlans.length} planned looks · {pieces.length} unique pieces
                ·{' '}
                {
                  pieces.filter((item) => trip.packedItemIds.includes(item.id))
                    .length
                }{' '}
                packed
              </p>
              <div className="packing-list">
                {pieces.map((item) => (
                  <label className="packing-item" key={item.id}>
                    <input
                      type="checkbox"
                      checked={trip.packedItemIds.includes(item.id)}
                      onChange={(event) =>
                        updateTrip(trip.id, {
                          packedItemIds: event.target.checked
                            ? [...trip.packedItemIds, item.id]
                            : trip.packedItemIds.filter((id) => id !== item.id),
                        })
                      }
                    />
                    <span>
                      <ItemImage item={item} sizes="56px" />
                    </span>
                    <strong>{item.name}</strong>
                  </label>
                ))}
              </div>
              {!pieces.length && (
                <p className="helper-text">
                  Schedule a look and select this trip to build its list.
                </p>
              )}
              <button
                className="button button-light"
                disabled={!pieces.length}
                onClick={() =>
                  downloadText(
                    'wearly-packing-list.txt',
                    `${trip.name}\n${trip.startDate} — ${trip.endDate}\n\n${pieces.map((item) => `${trip.packedItemIds.includes(item.id) ? '[x]' : '[ ]'} ${item.name} (${item.color})`).join('\n')}`,
                  )
                }
              >
                <Download size={17} /> Download packing list
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
