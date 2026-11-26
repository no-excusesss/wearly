'use client';

import { Bookmark, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useWearly } from '@/components/app-provider';
import { OutfitCard } from '@/components/outfit-card';
import { PageHeader } from '@/components/page-header';

export default function SavedPage() {
  const { outfits, wearOutfit, saveOutfit } = useWearly();
  const saved = outfits.filter((outfit) => outfit.saved);
  return (
    <div className="page">
      <PageHeader
        eyebrow="Your favourites"
        title="Saved looks"
        copy="The outfits worth returning to, all in one place."
      />
      {saved.length ? (
        <section className="saved-grid">
          {saved.map((outfit) => (
            <OutfitCard
              key={outfit.id}
              outfit={outfit}
              large
              onSave={() => saveOutfit(outfit.id)}
              onWear={() => wearOutfit(outfit.id)}
            />
          ))}
        </section>
      ) : (
        <section className="empty-state panel">
          <span>
            <Bookmark size={25} />
          </span>
          <h2>No saved looks yet</h2>
          <p>Style a new outfit and save the combinations you love.</p>
          <Link className="button button-dark" href="/studio">
            <Sparkles size={17} /> Open styling studio
          </Link>
        </section>
      )}
    </div>
  );
}
