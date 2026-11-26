'use client';

import { Bookmark, Check, Sparkles } from 'lucide-react';
import { occasions } from '@/lib/data';
import type { Outfit } from '@/lib/types';
import { ItemImage } from './item-image';
import Link from 'next/link';

export function OutfitCard({
  outfit,
  onSave,
  onWear,
  large = false,
}: {
  outfit: Outfit;
  onSave?: () => void;
  onWear?: () => void;
  large?: boolean;
}) {
  const occasion = occasions.find((entry) => entry.id === outfit.occasion);
  const occasionLabel =
    outfit.customOccasion?.name ?? occasion?.label ?? outfit.occasion;
  return (
    <article className={`outfit-card ${large ? 'outfit-card-large' : ''}`}>
      <div className="outfit-collage outfit-board-grid">
        {outfit.items.map((item, index) => (
          <div className={`collage-image collage-${index + 1}`} key={item.id}>
            <ItemImage item={item} sizes={large ? '260px' : '160px'} />
          </div>
        ))}
        <span className="occasion-badge">{occasionLabel}</span>
      </div>
      <div className="outfit-card-body">
        <p className="eyebrow">
          <Sparkles size={13} /> {outfit.moods.join(' · ')}
        </p>
        <h3>
          {outfit.customOccasion
            ? `Styled for ${occasionLabel}`
            : (occasion?.tone ?? 'Personal edit')}
        </h3>
        <p>{outfit.items.map((item) => item.name).join(' + ')}</p>
        {(onSave || onWear) && (
          <div className="outfit-actions">
            <Link className="button button-light button-small" href={`/planner?outfit=${encodeURIComponent(outfit.id)}`}>Plan this look</Link>
            {onWear && (
              <button
                className="button button-dark button-small"
                onClick={onWear}
              >
                <Check size={16} />{' '}
                {outfit.status === 'worn' ? 'Wear again' : 'Wear this look'}
              </button>
            )}
            {onSave && (
              <button
                className={`icon-button ${outfit.saved ? 'saved' : ''}`}
                onClick={onSave}
                aria-label="Save look"
              >
                <Bookmark
                  size={18}
                  fill={outfit.saved ? 'currentColor' : 'none'}
                />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
