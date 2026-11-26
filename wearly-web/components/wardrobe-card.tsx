'use client';

import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WardrobeItem } from '@/lib/types';
import { ItemImage } from './item-image';
import Link from 'next/link';
import { useWearly } from './app-provider';

export function WardrobeCard({
  item,
  onDelete,
  onEdit,
  compact = false,
}: {
  item: WardrobeItem;
  onDelete?: () => void;
  onEdit?: () => void;
  compact?: boolean;
}) {
  const { updateItem } = useWearly();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menu]);
  return (
    <article className={`wardrobe-card ${compact ? 'compact' : ''}`} data-availability={item.availability ?? 'clean'}>
      <div className="wardrobe-image">
        {!compact && <span className="garment-status">{({ clean: 'Ready to wear', wash: 'In the wash', packed: 'Packed away', unavailable: 'Unavailable' })[item.availability ?? 'clean']}</span>}
        <ItemImage
          item={item}
          sizes={compact ? '200px' : '(max-width: 700px) 50vw, 24vw'}
        />
        {!compact && (onDelete || onEdit) && (
          <div className="card-menu" ref={menuRef}>
            <button
              ref={triggerRef}
              className="floating-button"
              aria-label={`Options for ${item.name}`}
              aria-expanded={menu}
              onClick={() => setMenu((value) => !value)}
            >
              <MoreHorizontal size={18} />
            </button>
            {menu && (
              <div
                className="item-actions-menu"
                aria-label={`Actions for ${item.name}`}
              >
                {onEdit && (
                  <button
                    onClick={() => {
                      triggerRef.current?.focus();
                      setMenu(false);
                      onEdit();
                    }}
                  >
                    <Pencil size={17} /> Edit item
                  </button>
                )}
                {onDelete && (
                  <button
                    className="item-remove"
                    onClick={() => {
                      setMenu(false);
                      onDelete();
                    }}
                  >
                    <Trash2 size={17} /> Remove
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="wardrobe-card-copy">
        <span className="card-kicker">{item.category}</span>
        <h3>{item.name}</h3>
        {!compact && (
          <div className="wardrobe-item-tools">
            <label>
              <span className="visually-hidden">
                Availability for {item.name}
              </span>
              <select
                aria-label={`Availability for ${item.name}`}
                value={item.availability ?? 'clean'}
                onChange={(event) =>
                  updateItem(item.id, {
                    availability: event.target
                      .value as WardrobeItem['availability'],
                  })
                }
              >
                <option value="clean">Clean & ready</option>
                <option value="wash">In the wash</option>
                <option value="packed">Packed away</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </label>
            <Link href={`/studio?item=${encodeURIComponent(item.id)}`}>
              Style this piece
            </Link>
          </div>
        )}
        <p>
          <span className="color-swatches" aria-hidden="true">
            {item.color.split(/\s*\/\s*/).map((color, index) => (
              <span
                key={`${color}-${index}`}
                className="color-dot"
                style={{ background: color.toLowerCase() }}
              />
            ))}
          </span>
          {item.color} · {item.season}
        </p>
      </div>
    </article>
  );
}
