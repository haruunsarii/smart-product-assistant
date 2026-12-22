'use client';

import {
  CATEGORY_LABELS,
  SORT_LABELS,
  type CategoryFilter,
  type FilterState,
  type SortOption,
} from '@/lib/catalog';

interface FilterBarProps {
  filters: FilterState;
  hasActiveFilters: boolean;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

const CATEGORIES: CategoryFilter[] = ['all', 'kosu', 'outdoor', 'gunluk'];
const SORT_OPTIONS: SortOption[] = [
  'rating-desc',
  'price-asc',
  'price-desc',
  'reviews-desc',
];

export function FilterBar({
  filters,
  hasActiveFilters,
  onChange,
  onReset,
}: FilterBarProps) {
  return (
    <section className="filter-panel" aria-label="Ürün filtreleri">
      <div className="filter-top-row">
        <div className="field-group field-group--grow">
          <label htmlFor="catalog-search" className="field-label">
            Ürün, marka veya özellik ara
          </label>
          <input
            id="catalog-search"
            type="search"
            className="text-input"
            placeholder="Örn. su geçirmez, KuzeyRun, hafif..."
            value={filters.query}
            onChange={(event) =>
              onChange({ ...filters, query: event.target.value })
            }
          />
        </div>

        <button
          type="button"
          className="btn-ghost"
          onClick={onReset}
          disabled={!hasActiveFilters}
        >
          Filtreleri Sıfırla
        </button>
      </div>

      <div className="segmented-row">
        <div className="category-tabs" role="group" aria-label="Kategori seçimi">
          {CATEGORIES.map((category) => {
            const isActive = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                className={`category-btn${isActive ? ' category-btn--active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onChange({ ...filters, category })}
              >
                {CATEGORY_LABELS[category]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="filter-controls-row">
        <div className="field-group">
          <label htmlFor="max-price" className="field-label">
            En yüksek fiyat
          </label>
          <select
            id="max-price"
            className="select-input"
            value={filters.maxPrice === null ? '' : String(filters.maxPrice)}
            onChange={(event) => {
              const raw = event.target.value;
              onChange({
                ...filters,
                maxPrice: raw === '' ? null : Number(raw),
              });
            }}
          >
            <option value="">Limitsiz</option>
            <option value="2000">2.000 TL altı</option>
            <option value="2500">2.500 TL altı</option>
            <option value="3000">3.000 TL altı</option>
            <option value="3500">3.500 TL altı</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="min-rating" className="field-label">
            Minimum puan
          </label>
          <select
            id="min-rating"
            className="select-input"
            value={String(filters.minRating)}
            onChange={(event) =>
              onChange({ ...filters, minRating: Number(event.target.value) })
            }
          >
            <option value="0">Tümü</option>
            <option value="4.5">4.5 ve üzeri</option>
            <option value="4.7">4.7 ve üzeri</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="sort-by" className="field-label">
            Sıralama
          </label>
          <select
            id="sort-by"
            className="select-input"
            value={filters.sortBy}
            onChange={(event) =>
              onChange({
                ...filters,
                sortBy: event.target.value as SortOption,
              })
            }
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {SORT_LABELS[option]}
              </option>
            ))}
          </select>
        </div>

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={filters.waterproofOnly}
            onChange={(event) =>
              onChange({ ...filters, waterproofOnly: event.target.checked })
            }
          />
          <span>Sadece su geçirmez</span>
        </label>
      </div>
    </section>
  );
}
