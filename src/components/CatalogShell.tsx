'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  DEFAULT_FILTERS,
  filterProducts,
  type FilterState,
  type Product,
} from '@/lib/catalog';
import type { AssistantContext, ToolCallEvent } from '@/lib/assistant-schema';
import { AssistantChatPanel } from './AssistantChatPanel';
import { FilterBar } from './FilterBar';
import { ProductCard } from './ProductCard';

interface CatalogShellProps {
  initialProducts: Product[];
}

const MAX_COMPARE_ITEMS = 2;

export function CatalogShell({ initialProducts }: CatalogShellProps) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
  const [toolBanner, setToolBanner] = useState<string | null>(null);

  const filteredProducts = useMemo(
    () => filterProducts(initialProducts, filters),
    [initialProducts, filters],
  );

  const hasActiveFilters = useMemo(
    () =>
      filters.query.trim() !== '' ||
      filters.category !== 'all' ||
      filters.maxPrice !== null ||
      filters.waterproofOnly ||
      filters.minRating > 0 ||
      filters.sortBy !== 'rating-desc',
    [filters],
  );

  const assistantContext = useMemo<AssistantContext>(
    () => ({
      route: '/',
      activeFilters: filters,
      selectedProductIds: selectedIds,
    }),
    [filters, selectedIds],
  );

  const handleManualFilterChange = useCallback((next: FilterState) => {
    setFilters(next);
    setToolBanner(null);
  }, []);

  const handleApplyToolFilters = useCallback((toolCall: ToolCallEvent) => {
    const { args, summary, toolName } = toolCall;
    setSelectionNotice(null);
    setFilters((prev) => ({
      ...prev,
      ...(args.query !== undefined ? { query: args.query } : {}),
      ...(args.category !== undefined ? { category: args.category } : {}),
      ...(args.maxPrice !== undefined ? { maxPrice: args.maxPrice } : {}),
      ...(args.waterproofOnly !== undefined
        ? { waterproofOnly: args.waterproofOnly }
        : {}),
      ...(args.minRating !== undefined ? { minRating: args.minRating } : {}),
      ...(args.sortBy !== undefined ? { sortBy: args.sortBy } : {}),
    }));
    if (args.selectTopIds && args.selectTopIds.length > 0) {
      setSelectedIds(args.selectTopIds.slice(0, MAX_COMPARE_ITEMS));
    }
    setToolBanner(`Asistan (${toolName}) filtreleri güncelledi: ${summary}`);
  }, []);

  function handleToggleSelect(productId: string) {
    setSelectionNotice(null);
    setSelectedIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= MAX_COMPARE_ITEMS) {
        setSelectionNotice(
          'Karşılaştırma için en fazla 2 ürün seçebilirsin. Başka bir ürün eklemek için önce seçili olanlardan birini çıkar.',
        );
        return prev;
      }
      return [...prev, productId];
    });
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
    setSelectionNotice(null);
    setToolBanner(null);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <div className="brand-group">
            <span className="eyebrow">Proje 1 · Adım 3</span>
            <h1 className="site-title">Akıllı Ürün Arama ve Karşılaştırma Asistanı</h1>
            <p className="site-subtitle">
              Tool Calling (<code>applyCatalogFilters</code>), <code>Zod</code> doğrulamalı Generative UI (<code>&lt;CompareCard /&gt;</code>) ve güvenli akış
            </p>
          </div>
          <div className="header-stats">
            <span className="stat-chip">Katalog: {initialProducts.length} ürün</span>
            <span className="stat-chip stat-chip--accent">
              Seçili: {selectedIds.length} / {MAX_COMPARE_ITEMS}
            </span>
          </div>
        </div>
      </header>

      <main className="workspace-layout">
        <div className="catalog-column">
          <FilterBar
            filters={filters}
            hasActiveFilters={hasActiveFilters}
            onChange={handleManualFilterChange}
            onReset={handleResetFilters}
          />

          {toolBanner && (
            <div className="tool-applied-banner" role="status">
              <span>{toolBanner}</span>
              <button
                type="button"
                className="mini-text-btn"
                onClick={() => setToolBanner(null)}
              >
                Kapat
              </button>
            </div>
          )}

          <div className="results-bar">
            <p className="results-count" aria-live="polite">
              {filteredProducts.length} ürün listeleniyor{' '}
              <span>({initialProducts.length} ürün içinden)</span>
            </p>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setSelectedIds([]);
                  setSelectionNotice(null);
                }}
              >
                Seçimi Temizle ({selectedIds.length})
              </button>
            )}
          </div>

          {selectionNotice && (
            <div className="selection-notice" role="status">
              {selectionNotice}
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="empty-state">
              <h3>Bu filtrelere uyan ürün bulunamadı</h3>
              <p>
                Fiyat limitini yükseltmeyi, arama kelimesini sadeleştirmeyi veya
                tüm filtreleri sıfırlamayı deneyebilirsin.
              </p>
              <button
                type="button"
                className="category-btn category-btn--active"
                onClick={handleResetFilters}
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <section className="product-grid" aria-label="Ürün listesi">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isSelected={selectedIds.includes(product.id)}
                  onToggleSelect={handleToggleSelect}
                />
              ))}
            </section>
          )}
        </div>

        <AssistantChatPanel
          context={assistantContext}
          onApplyToolFilters={handleApplyToolFilters}
        />
      </main>
    </div>
  );
}
