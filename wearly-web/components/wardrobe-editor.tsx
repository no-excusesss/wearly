'use client';

import { Check, ImagePlus, Plus, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useWearly } from './app-provider';
import { ItemImage } from './item-image';
import { categories } from '@/lib/data';
import { prepareImage } from '@/lib/prepare-image';
import type { ClothingCategory, WardrobeItem } from '@/lib/types';

export function WardrobeEditor({
  item,
  onClose,
  onSaved,
}: {
  item?: WardrobeItem;
  onClose: () => void;
  onSaved: (name: string, category: ClothingCategory) => void;
}) {
  const { addItem, updateItem } = useWearly();
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const closeRef = useRef(onClose);
  const titleId = useId();
  closeRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    formRef.current
      ?.querySelector<HTMLInputElement>('[name="name"]')
      ?.focus({ preventScroll: true });
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab') return;
      const elements = [
        ...(formRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not([type="file"]), select',
        ) ?? []),
      ].filter((element) => element.getClientRects().length > 0);
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);

  const chooseImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      setPreview(await prepareImage(file));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'We could not process that image.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (processing) return;
    if (!preview && !item?.imageUri) {
      setError('Add a clear photo before saving this piece.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name')).trim();
    const color = String(form.get('color')).trim();
    if (!name || !color) {
      setError('Add an item name and colour.');
      return;
    }
    const category = String(form.get('category')) as ClothingCategory;
    const draft = {
      name,
      category,
      color,
      imageUri: preview || item!.imageUri,
      imagePosition: preview ? undefined : item?.imagePosition,
      imageSize: preview ? undefined : item?.imageSize,
      style: String(form.get('style')).trim() || 'Personal',
      season: String(form.get('season')) || 'All season',
      availability: String(
        form.get('availability'),
      ) as WardrobeItem['availability'],
      material: String(form.get('material')).trim(),
      fit: String(form.get('fit')) as WardrobeItem['fit'],
      warmth: Number(form.get('warmth')) as WardrobeItem['warmth'],
      price: form.get('price') ? Number(form.get('price')) : undefined,
      currency: String(form.get('currency')),
    };
    if (item) updateItem(item.id, draft);
    else addItem(draft);
    onSaved(name, category);
  };

  const seasons = [
    ...new Set([
      'All season',
      'Spring',
      'Summer',
      'Autumn',
      'Winter',
      'Spring / Summer',
      'Spring / Autumn',
      'Autumn / Winter',
      ...(item?.season ? [item.season] : []),
    ]),
  ];

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        ref={formRef}
        className="add-modal wardrobe-editor"
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="add-item-form"
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">
              {item ? 'Make it yours' : 'Grow your collection'}
            </p>
            <h2 id={titleId}>{item ? 'Edit your piece' : 'Add a piece'}</h2>
            <p className="editor-intro">
              {item
                ? 'A few small details. A better-styled wardrobe.'
                : 'Your next great look starts with what you own.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
        <button
          type="button"
          className={`upload-field editor-upload ${preview || item ? 'has-image' : ''}`}
          data-testid="image-upload"
          aria-label={
            item || preview ? 'Replace item photo' : 'Upload item photo'
          }
          onClick={() => fileRef.current?.click()}
          disabled={processing}
        >
          {preview ? (
            <span
              className="editor-preview"
              style={{ backgroundImage: `url(${preview})` }}
            />
          ) : item ? (
            <ItemImage item={item} sizes="300px" />
          ) : (
            <>
              <ImagePlus size={30} />
              <strong>Upload a clear photo</strong>
              <span>JPG, PNG or WEBP · up to 15 MB</span>
            </>
          )}
          {(preview || item) && (
            <span className="editor-photo-action">
              <ImagePlus size={16} />
              {processing ? 'Preparing photo…' : 'Replace photo'}
            </span>
          )}
        </button>
        <input
          className="visually-hidden"
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={chooseImage}
          data-testid="image-input"
          tabIndex={-1}
        />
        <div className="form-grid">
          <label className="field full">
            <span>Item name</span>
            <input
              name="name"
              required
              defaultValue={item?.name}
              placeholder="e.g. Cream linen shirt"
              maxLength={100}
            />
          </label>
          <label className="field">
            <span>Category</span>
            <select
              name="category"
              aria-label="Category"
              defaultValue={item?.category ?? 'top'}
            >
              {categories.map((entry) => (
                <option value={entry.id} key={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Colour</span>
            <input
              name="color"
              required
              defaultValue={item?.color}
              placeholder="e.g. Black / White / Red"
              maxLength={80}
            />
          </label>
          <label className="field">
            <span>Style</span>
            <input
              name="style"
              defaultValue={item?.style}
              placeholder="e.g. Casual"
              maxLength={100}
            />
          </label>
          <label className="field">
            <span>Season</span>
            <select
              name="season"
              aria-label="Season"
              defaultValue={item?.season ?? 'All season'}
            >
              {seasons.map((season) => (
                <option key={season}>{season}</option>
              ))}
            </select>
          </label>
        </div>
        <details className="feature-details">
          <summary>
            Care, fit & purchase details <span>Optional</span>
          </summary>
          <div className="form-grid">
            <label className="field">
              <span>Availability</span>
              <select
                name="availability"
                defaultValue={item?.availability ?? 'clean'}
              >
                <option value="clean">Clean & ready</option>
                <option value="wash">In the wash</option>
                <option value="packed">Packed away</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </label>
            <label className="field">
              <span>Material</span>
              <input
                name="material"
                defaultValue={item?.material ?? ''}
                placeholder="e.g. Cotton, linen, wool"
                maxLength={80}
              />
            </label>
            <label className="field">
              <span>Fit</span>
              <select name="fit" defaultValue={item?.fit ?? 'regular'}>
                {['regular', 'slim', 'relaxed', 'oversized'].map((fit) => (
                  <option key={fit}>{fit}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Warmth</span>
              <select name="warmth" defaultValue={item?.warmth ?? 2}>
                <option value="1">Lightweight</option>
                <option value="2">Midweight</option>
                <option value="3">Warm / insulated</option>
              </select>
            </label>
            <label className="field">
              <span>Purchase price</span>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                defaultValue={item?.price ?? ''}
                placeholder="Optional"
              />
            </label>
            <label className="field">
              <span>Currency</span>
              <select name="currency" defaultValue={item?.currency ?? 'NGN'}>
                {['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'GHS', 'ZAR'].map(
                  (currency) => (
                    <option key={currency}>{currency}</option>
                  ),
                )}
              </select>
            </label>
          </div>
        </details>
        {error && (
          <p className="auth-error wardrobe-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="button button-light"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button button-accent" disabled={processing}>
            {item ? <Check size={18} /> : <Plus size={18} />}
            {processing
              ? 'Preparing photo…'
              : item
                ? 'Save changes'
                : 'Add to wardrobe'}
          </button>
        </div>
      </form>
    </div>
  );
}
