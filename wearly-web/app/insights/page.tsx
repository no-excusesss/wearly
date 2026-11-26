'use client';
import Link from 'next/link';
import { ArrowUpRight, ChartNoAxesCombined, Sparkles } from 'lucide-react';
import { useWearly } from '@/components/app-provider';
import { PageHeader } from '@/components/page-header';
import { ItemImage } from '@/components/item-image';
import { categories } from '@/lib/data';
export default function InsightsPage() {
  const { wardrobe, wearEvents: events } = useWearly();
  const counts = new Map<string, number>();
  const lastWorn = new Map<string, string>();
  events.forEach((event) =>
    new Set(event.outfit.items.map((item) => item.id)).forEach((id) => {
      counts.set(id, (counts.get(id) ?? 0) + 1);
      if (event.wornAt > (lastWorn.get(id) ?? ''))
        lastWorn.set(id, event.wornAt);
    }),
  );
  const rotation = wardrobe.filter((item) => counts.has(item.id)).length;
  const ranked = [...wardrobe].sort(
    (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0),
  );
  const neglected = [...wardrobe]
    .filter((item) => !item.availability || item.availability === 'clean')
    .sort(
      (a, b) =>
        (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0) ||
        a.createdAt.localeCompare(b.createdAt),
    )
    .slice(0, 6);
  return (
    <div className="page">
      <PageHeader
        eyebrow="A wardrobe that earns its place"
        title="Wear more of what you own."
        copy="Real wear history. Useful patterns. No made-up sustainability scores."
      />
      <div className="feature-route-links">
        <Link href="/planner">Open outfit planner ↗</Link>
        <Link href="/history">Your wear journal ↗</Link>
      </div>
      <section className="insight-grid">
        <article className="insight-card dark">
          <ChartNoAxesCombined />
          <strong>{events.length}</strong>
          <p>wear events</p>
          <small>Repeat wears count too</small>
        </article>
        <article className="insight-card">
          <strong>
            {wardrobe.length
              ? Math.round((rotation / wardrobe.length) * 100)
              : 0}
            %
          </strong>
          <p>wardrobe in rotation</p>
          <small>
            {rotation} of {wardrobe.length} pieces worn
          </small>
        </article>
        <article className="insight-card">
          <strong>{wardrobe.length - rotation}</strong>
          <p>pieces waiting their turn</p>
          <small>Not yet logged as worn</small>
        </article>
        <article className="insight-card accent">
          <strong>
            {wardrobe.filter((item) => item.availability === 'wash').length}
          </strong>
          <p>pieces in the wash</p>
          <small>Excluded from new suggestions</small>
        </article>
      </section>
      <section className="insights-hero panel">
        <div>
          <p className="eyebrow">
            <Sparkles size={17} /> Rediscover, don’t replace
          </p>
          <h2>
            Your next favourite
            <br />
            <em>might already be here.</em>
          </h2>
          <p>Give the pieces you wear least a fresh combination.</p>
          <Link className="button button-dark" href="/studio?rediscover=true">
            Style my overlooked pieces <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="rediscover-grid">
          {neglected.map((item) => (
            <Link
              href={`/studio?item=${encodeURIComponent(item.id)}&rediscover=true`}
              key={item.id}
            >
              <div>
                <ItemImage item={item} sizes="160px" />
              </div>
              <strong>{item.name}</strong>
              <small>{counts.get(item.id) ?? 0} wears</small>
            </Link>
          ))}
        </div>
      </section>
      <div className="planning-layout">
        <section className="feature-panel panel">
          <h2>Most reached for</h2>
          <p className="helper-text">
            Add actual wears in the studio or saved looks to build your picture.
          </p>
          {ranked
            .filter((item) => counts.has(item.id))
            .slice(0, 8)
            .map((item) => (
              <div className="insight-item" key={item.id}>
                <span>
                  <ItemImage item={item} sizes="60px" />
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <small>
                    Last worn{' '}
                    {new Date(lastWorn.get(item.id)!).toLocaleDateString()}
                  </small>
                </div>
                <b>{counts.get(item.id)} wears</b>
              </div>
            ))}
          {!events.length && (
            <p className="helper-text">
              Your first logged outfit starts the story.
            </p>
          )}
        </section>
        <section className="feature-panel panel">
          <h2>Cost per wear</h2>
          <p className="helper-text">
            Purchase price ÷ logged wears. Add a price and currency when editing
            a piece. Different currencies are never added together.
          </p>
          {wardrobe
            .filter((item) => item.price !== undefined)
            .map((item) => (
              <div className="insight-item" key={item.id}>
                <span>
                  <ItemImage item={item} sizes="60px" />
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <small>
                    {counts.get(item.id) ?? 0} logged wears ·{' '}
                    {item.currency ?? 'NGN'}
                  </small>
                </div>
                <b>
                  {counts.get(item.id)
                    ? new Intl.NumberFormat(undefined, {
                        style: 'currency',
                        currency: item.currency ?? 'NGN',
                        maximumFractionDigits: 2,
                      }).format(item.price! / counts.get(item.id)!)
                    : 'Not worn yet'}
                </b>
              </div>
            ))}
          {!wardrobe.some((item) => item.price !== undefined) && (
            <Link className="text-action" href="/wardrobe">
              Add purchase details to a piece ↗
            </Link>
          )}
        </section>
      </div>
      <section className="feature-panel panel">
        <h2>Your collection, by category</h2>
        <div className="category-bars">
          {categories.map((category) => {
            const total = wardrobe.filter(
              (item) => item.category === category.id,
            ).length;
            const used = wardrobe.filter(
              (item) => item.category === category.id && counts.has(item.id),
            ).length;
            return (
              <div key={category.id}>
                <strong>{category.label}</strong>
                <span>
                  {used} worn / {total} owned
                </span>
                <progress
                  aria-label={`${category.label} rotation`}
                  value={used}
                  max={total || 1}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
