'use client';

import { Download, ImagePlus, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useWearly } from '@/components/app-provider';
import { Chip } from '@/components/chips';
import { PageHeader } from '@/components/page-header';
import { WardrobeCard } from '@/components/wardrobe-card';
import { WardrobeEditor } from '@/components/wardrobe-editor';
import { BulkUpload } from '@/components/bulk-upload';
import { categories, seedWardrobe } from '@/lib/data';
import { itemMatchesGender } from '@/lib/gender';
import type { ClothingCategory, WardrobeItem } from '@/lib/types';

export default function WardrobePage() {
  const { wardrobe, deleteItem, importSamples, profile } = useWearly();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ClothingCategory | 'all'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [editingItem, setEditingItem] = useState<WardrobeItem>();
  const [notice, setNotice] = useState('');
  const [bulk, setBulk] = useState(false);
  const [availability, setAvailability] = useState('all');
  const missingSamples = seedWardrobe.filter(
    (item) => itemMatchesGender(item, profile.gender) && !wardrobe.some((owned) => owned.id === item.id),
  ).length;

  const visible = useMemo(
    () =>
      wardrobe.filter((item) => {
        const matchesFilter = filter === 'all' || item.category === filter;
        const haystack =
          `${item.name} ${item.color} ${item.style} ${item.season}`.toLowerCase();
        return (
          matchesFilter &&
          (availability === 'all' ||
            (item.availability ?? 'clean') === availability) &&
          haystack.includes(query.trim().toLowerCase())
        );
      }),
    [filter, query, wardrobe, availability],
  );

  return (
    <div className="page">
      <PageHeader
        eyebrow="Your personal collection"
        title="My wardrobe"
        copy={`${wardrobe.length} pieces, ready to become something new.`}
        action={
          <button
            className="button button-dark"
            onClick={() => setShowAdd(true)}
          >
            <Plus size={18} /> Add a piece
          </button>
        }
      />
      <section className="sample-wardrobe panel" aria-labelledby="sample-wardrobe-title">
        <div>
          <h2 id="sample-wardrobe-title">Try Wearly with a sample wardrobe</h2>
          <p>Import sample pieces to test outfits and explore styling. It’s optional: add your own clothes anytime. Importing again adds only missing samples and keeps your clothes and edits.</p>
        </div>
        <button className="button button-light" onClick={() => {
          importSamples();
          setFilter('all');
          setQuery('');
          setAvailability('all');
          setNotice(missingSamples ? `${missingSamples} sample pieces added to your wardrobe. You can edit or remove them anytime.` : 'All sample pieces are already in your wardrobe. No duplicates were added.');
        }}>
          <Download size={17} /> Import sample wardrobe
        </button>
      </section>
      {notice && (
        <div className="toast" role="status">
          <ImagePlus size={18} /> {notice}
        </div>
      )}
      {bulk && <BulkUpload onClose={() => setBulk(false)} />}
      <div className="collection-actions">
        <button className="button button-light" onClick={() => setBulk(true)}>
          <ImagePlus size={18} /> Bulk upload
        </button>
        <label className="field">
          <span>Availability</span>
          <select
            value={availability}
            onChange={(event) => setAvailability(event.target.value)}
          >
            <option value="all">All availability</option>
            <option value="clean">Clean & ready</option>
            <option value="wash">In the wash</option>
            <option value="packed">Packed away</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </label>
      </div>
      <div className="wardrobe-toolbar panel">
        <label className="search-field">
          <Search size={18} />
          <input
            id="wardrobe-search"
            aria-label="Search wardrobe"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by item, colour or style"
          />
        </label>
        <div className="toolbar-divider" />
        <div className="filter-chips">
          <SlidersHorizontal size={17} />{' '}
          <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>
            All pieces
          </Chip>
          {categories.map((entry) => (
            <Chip
              key={entry.id}
              selected={filter === entry.id}
              onClick={() => setFilter(entry.id)}
            >
              {entry.label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="collection-heading">
        <h2>
          {filter === 'all'
            ? 'The collection'
            : categories.find((entry) => entry.id === filter)?.label}
        </h2>
        <span>
          {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
        </span>
      </div>
      {visible.length ? (
        <section className="wardrobe-grid">
          {visible.map((item) => (
            <WardrobeCard
              item={item}
              key={item.id}
              onEdit={() => setEditingItem(item)}
              onDelete={() => {
                if (window.confirm(`Remove ${item.name} from your wardrobe?`))
                  deleteItem(item.id);
              }}
            />
          ))}
        </section>
      ) : (
        <div className="empty-state panel">
          <span>
            <Search size={24} />
          </span>
          <h2>{wardrobe.length ? 'No pieces found' : 'Make room for your style'}</h2>
          <p>{wardrobe.length ? 'Try another search or add something new to your wardrobe.' : 'Add your first piece, upload several photos, or use the optional sample wardrobe above to try things out.'}</p>
          <button
            className="button button-dark"
            onClick={() => setShowAdd(true)}
          >
            <Plus size={17} /> Add a piece
          </button>
        </div>
      )}

      {(showAdd || editingItem) && (
        <WardrobeEditor
          item={editingItem}
          onClose={() => {
            setShowAdd(false);
            setEditingItem(undefined);
          }}
          onSaved={(name, category) => {
            setFilter(category);
            setQuery('');
            setNotice(
              editingItem
                ? `${name} was updated.`
                : `${name} was added to your wardrobe.`,
            );
            setShowAdd(false);
            setEditingItem(undefined);
            window.setTimeout(() => setNotice(''), 2600);
          }}
        />
      )}
    </div>
  );
}
