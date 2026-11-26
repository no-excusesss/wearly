'use client';

import { ArrowLeftRight, Check, ChevronDown, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ItemImage } from './item-image';
import { categories } from '@/lib/data';
import { reviewOutfitSwap } from '@/lib/stylist';
import type { StylingInput } from '@/lib/stylist';
import type { WardrobeItem } from '@/lib/types';

export function OutfitSwapPicker({
  item,
  items,
  input,
  disabled,
  onConfirm,
}: {
  item: WardrobeItem;
  items: WardrobeItem[];
  input: StylingInput;
  disabled: boolean;
  onConfirm: (
    replacement: WardrobeItem,
    review: string,
    matches: boolean,
  ) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [position, setPosition] = useState({
    top: 16,
    left: 16,
    width: 440,
    maxHeight: 600,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const reviewRef = useRef<HTMLElement>(null);
  const id = useId();
  const category =
    categories.find((entry) => entry.id === item.category)?.label ??
    item.category;
  const candidates = useMemo(
    () =>
      input.wardrobe.filter(
        (candidate) =>
          candidate.category === item.category &&
          candidate.id !== item.id &&
          !items.some((other) => other.id === candidate.id),
      ),
    [input.wardrobe, item.id, item.category, items],
  );
  const options = candidates.filter((candidate) =>
    `${candidate.name} ${candidate.color} ${candidate.style}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const selected = candidates.find((candidate) => candidate.id === selectedId);
  const review = selected
    ? reviewOutfitSwap(input, items, item.id, selected)
    : null;
  const unavailable =
    !!selected?.availability && selected.availability !== 'clean';

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    const reposition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(440, window.innerWidth - 32);
      const below = window.innerHeight - rect.bottom - 26;
      const above = rect.top - 26;
      const useBelow = below >= 500 || below >= above;
      const maxHeight = Math.min(
        620,
        Math.max(260, useBelow ? below : above),
        window.innerHeight - 32,
      );
      setPosition({
        width,
        maxHeight,
        left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
        top: Math.max(
          16,
          Math.min(
            useBelow ? rect.bottom + 10 : rect.top - maxHeight - 10,
            window.innerHeight - maxHeight - 16,
          ),
        ),
      });
    };
    const outside = (event: PointerEvent) => {
      if (
        !panelRef.current?.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    reposition();
    searchRef.current?.focus({ preventScroll: true });
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  useEffect(() => {
    if (!open) return;
    if (panelRef.current) panelRef.current.scrollTop = 0;
    if (selectedId) reviewRef.current?.focus({ preventScroll: true });
    else searchRef.current?.focus({ preventScroll: true });
  }, [selectedId, open]);

  const confirm = (replacement: WardrobeItem) => {
    if (replacement.availability && replacement.availability !== 'clean')
      return;
    const latest = reviewOutfitSwap(input, items, item.id, replacement);
    onConfirm(replacement, latest.reasons.join(' '), latest.matches);
    close();
  };

  return (
    <>
      <button
        ref={triggerRef}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        onClick={() => {
          setOpen(!open);
          setSearch('');
          setSelectedId('');
        }}
      >
        Swap piece <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            className="swap-picker"
            ref={panelRef}
            id={id}
            role="dialog"
            aria-label={`Swap ${item.name}`}
            style={position}
          >
            <header className="swap-picker-heading">
              <div>
                <span>
                  {category} · {candidates.length} alternatives
                </span>
                <h3>Choose your replacement</h3>
                <p>Replacing {item.name}</p>
              </div>
              <button
                className="swap-close"
                aria-label="Close swap picker"
                onClick={close}
              >
                <X size={20} />
              </button>
            </header>
            {!selected && (
              <>
                <label className="swap-search">
                  <Search size={18} aria-hidden="true" />
                  <input
                    ref={searchRef}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={`Search ${category.toLowerCase()}…`}
                    aria-label={`Search ${category.toLowerCase()}`}
                  />
                </label>
                <div
                  className="swap-options"
                  role="listbox"
                  aria-label={`${category} from your wardrobe`}
                  ref={listRef}
                  onKeyDown={(event) => {
                    if (
                      !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(
                        event.key,
                      )
                    )
                      return;
                    event.preventDefault();
                    const buttons = Array.from(
                      listRef.current?.querySelectorAll<HTMLButtonElement>(
                        '[role="option"]',
                      ) ?? [],
                    );
                    const current = buttons.findIndex(
                      (button) => button === document.activeElement,
                    );
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? buttons.length - 1
                          : (current +
                              (event.key === 'ArrowDown' ? 1 : -1) +
                              buttons.length) %
                            buttons.length;
                    buttons[next]?.focus();
                  }}
                >
                  {options.map((candidate, index) => (
                    <button
                      key={candidate.id}
                      role="option"
                      aria-selected={selectedId === candidate.id}
                      tabIndex={
                        selectedId === candidate.id ||
                        (!selectedId && index === 0)
                          ? 0
                          : -1
                      }
                      onClick={() => setSelectedId(candidate.id)}
                    >
                      <span className="swap-option-image">
                        <ItemImage item={candidate} sizes="60px" />
                      </span>
                      <span className="swap-option-copy">
                        <strong>{candidate.name}</strong>
                        <small>
                          {candidate.color} · {candidate.style}
                        </small>
                        {candidate.availability &&
                          candidate.availability !== 'clean' && (
                            <small className="swap-unavailable">
                              Not ready · {candidate.availability}
                            </small>
                          )}
                      </span>
                      {selectedId === candidate.id && (
                        <Check size={19} aria-hidden="true" />
                      )}
                    </button>
                  ))}
                  {!options.length && (
                    <p className="swap-empty">
                      {candidates.length
                        ? 'No pieces match your search.'
                        : `No other ${category.toLowerCase()} in your wardrobe yet. Add a piece to try a swap.`}
                    </p>
                  )}
                </div>
              </>
            )}
            {selected && (
              <div className="swap-selected">
                <span className="swap-option-image">
                  <ItemImage item={selected} sizes="60px" />
                </span>
                <div>
                  <strong>{selected.name}</strong>
                  <button
                    className="swap-change-piece"
                    onClick={() => {
                      setSelectedId('');
                      setSearch('');
                    }}
                  >
                    <ArrowLeftRight size={17} aria-hidden="true" />
                    Choose a different piece
                  </button>
                </div>
              </div>
            )}
            {selected && review ? (
              <section
                ref={reviewRef}
                tabIndex={-1}
                className={`swap-review ${review.matches ? 'swap-match' : 'swap-caution'}`}
                aria-label="Swap compatibility review"
                aria-live="polite"
              >
                <h4>
                  <Sparkles size={18} />
                  {review.matches
                    ? 'A good match for this look'
                    : 'This choice needs a rethink'}
                </h4>
                <ul>
                  {review.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                {!review.matches && review.alternative && (
                  <div className="swap-alternative">
                    <span className="swap-option-image">
                      <ItemImage item={review.alternative} sizes="60px" />
                    </span>
                    <div>
                      <strong>
                        A better fit: {review.alternative.name}
                        {review.alternative.id === item.id
                          ? ' (your original piece)'
                          : ''}
                      </strong>
                      <p>
                        {
                          reviewOutfitSwap(
                            input,
                            items,
                            item.id,
                            review.alternative,
                          ).reasons[0]
                        }
                      </p>
                      <p>Would you prefer this instead?</p>
                    </div>
                    <button
                      className="button button-dark"
                      onClick={() => confirm(review.alternative!)}
                    >
                      Use suggested alternative
                    </button>
                  </div>
                )}
                {!review.matches && !review.alternative && (
                  <p>
                    No better replacement works with every piece you are
                    keeping. You can keep the original outfit or try changing
                    another piece.
                  </p>
                )}
                <div className="swap-review-actions">
                  <button
                    className={`button ${review.matches ? 'button-dark' : 'button-light'}`}
                    disabled={unavailable}
                    onClick={() => confirm(selected)}
                  >
                    {review.matches ? 'Apply swap' : 'Keep my choice'}
                  </button>
                  <button className="button button-light" onClick={close}>
                    Cancel
                  </button>
                </div>
              </section>
            ) : (
              <p className="swap-helper">
                Select a piece to review its occasion fit, colours and
                compatibility with the rest of your look.
              </p>
            )}
            <p className="swap-disclaimer">
              Guidance uses your item details and styling brief, not a visual
              try-on. Nothing changes until you confirm.
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
