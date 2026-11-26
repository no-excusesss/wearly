'use client';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useWearly } from './app-provider';
import { analyseUpload } from '@/lib/smart-upload';
import { categories } from '@/lib/data';
import type { ClothingCategory } from '@/lib/types';
type Draft = Awaited<ReturnType<typeof analyseUpload>> & {
  id: string;
  duplicate: boolean;
  include: boolean;
};
export function BulkUpload({ onClose }: { onClose: () => void }) {
  const { wardrobe, addItems } = useWearly();
  const [rows, setRows] = useState<Draft[]>([]);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
      if (event.key === 'Tab') {
        const list = [
          ...(dialog.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select',
          ) ?? []),
        ].filter((node) => node.getClientRects().length);
        if (event.shiftKey && document.activeElement === list[0]) {
          event.preventDefault();
          list.at(-1)?.focus();
        } else if (!event.shiftKey && document.activeElement === list.at(-1)) {
          event.preventDefault();
          list[0]?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = old;
      document.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, [busy, onClose]);
  const update = (id: string, patch: Partial<Draft>) =>
    setRows((list) =>
      list.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  async function process(files: FileList | null) {
    if (!files) return;
    if (files.length > 20) {
      setMessage('Choose up to 20 photos at a time.');
      return;
    }
    setBusy(true);
    setMessage('Preparing your pieces…');
    const next: Draft[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files))
      try {
        const item = await analyseUpload(file, remove);
        const duplicate =
          rows
            .concat(next)
            .some((row) => row.fingerprint === item.fingerprint) ||
          wardrobe.some(
            (row) =>
              row.imageUri === item.imageUri ||
              row.imageFingerprint === item.fingerprint ||
              row.name.toLowerCase() === item.name.toLowerCase(),
          );
        next.push({
          ...item,
          id: crypto.randomUUID(),
          duplicate,
          include: !duplicate,
        });
      } catch (cause) {
        errors.push(
          `${file.name}: ${cause instanceof Error ? cause.message : 'Could not process image'}`,
        );
      }
    setRows((list) => [...list, ...next]);
    setMessage(
      errors.length
        ? errors.join(' · ')
        : `${next.length} photos ready. Check names, colours and categories before saving.`,
    );
    setBusy(false);
  }
  return (
    <div className="modal-backdrop">
      <div
        className="bulk-modal panel"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-title"
      >
        <header className="modal-header">
          <div>
            <p className="eyebrow">Less admin. More outfits.</p>
            <h2 id="bulk-title">Add your collection</h2>
          </div>
          <button
            className="icon-button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close bulk upload"
          >
            <X />
          </button>
        </header>
        <p className="helper-text">
          Photos stay on this device until your account syncs. Names and
          categories are suggested from filenames; colour is estimated from the
          photo. Review each suggestion.
        </p>
        <label className="check-field">
          <input
            type="checkbox"
            checked={remove}
            onChange={(event) => setRemove(event.target.checked)}
            disabled={busy}
          />{' '}
          Try removing a plain, light background
        </label>
        <p className="helper-text">
          Simple backgrounds only—not AI segmentation. Similar-colour garments
          can lose detail. Leave this off for complex photos.
        </p>
        <label className="bulk-file-picker button button-light">
          <ImagePlus size={20} />
          {busy ? 'Processing…' : 'Choose up to 20 photos'}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={async (event) => {
              const input = event.currentTarget;
              await process(input.files);
              input.value = '';
            }}
          />
        </label>
        {message && (
          <p className="feature-notice" role="status">
            {message}
          </p>
        )}
        <div className="bulk-rows">
          {rows.map((row) => (
            <article className="bulk-row" key={row.id}>
              <img src={row.imageUri} alt={row.name} />
              <div>
                <label className="field">
                  <span>Item name</span>
                  <input
                    value={row.name}
                    maxLength={100}
                    onChange={(event) =>
                      update(row.id, { name: event.target.value })
                    }
                  />
                </label>
                <div className="form-grid">
                  <label className="field">
                    <span>Category</span>
                    <select
                      value={row.category}
                      onChange={(event) =>
                        update(row.id, {
                          category: event.target.value as ClothingCategory,
                        })
                      }
                    >
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Colour</span>
                    <input
                      value={row.color}
                      onChange={(event) =>
                        update(row.id, { color: event.target.value })
                      }
                    />
                  </label>
                </div>
                <label className="field">
                  <span>Style</span>
                  <input
                    value={row.style}
                    onChange={(event) =>
                      update(row.id, { style: event.target.value })
                    }
                  />
                </label>
                <label className="check-field">
                  <input
                    type="checkbox"
                    checked={row.include}
                    onChange={(event) =>
                      update(row.id, { include: event.target.checked })
                    }
                  />
                  {row.duplicate
                    ? 'Possible duplicate · include anyway'
                    : 'Include this piece'}
                </label>
                <small>
                  {row.removed
                    ? 'Plain background removed'
                    : 'Original background kept'}
                </small>
              </div>
            </article>
          ))}
        </div>
        <footer className="modal-actions">
          <button
            className="button button-light"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="button button-accent"
            disabled={
              busy ||
              !rows.some((row) => row.include) ||
              rows.some(
                (row) => row.include && (!row.name.trim() || !row.color.trim()),
              )
            }
            onClick={() => {
              addItems(
                rows
                  .filter((row) => row.include)
                  .map(
                    ({
                      name,
                      color,
                      category,
                      style,
                      imageUri,
                      fingerprint,
                    }) => ({
                      name: name.trim(),
                      color: color.trim(),
                      category,
                      style: style.trim() || 'Personal',
                      imageUri,
                      imageFingerprint: fingerprint,
                      season: 'All season',
                      availability: 'clean',
                    }),
                  ),
              );
              onClose();
            }}
          >
            Add {rows.filter((row) => row.include).length} pieces
          </button>
        </footer>
      </div>
    </div>
  );
}
