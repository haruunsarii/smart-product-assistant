import rawProducts from '@/data/products.json';

export type ProductCategory = 'kosu' | 'outdoor' | 'gunluk';
export type CategoryFilter = 'all' | ProductCategory;
export type SortOption = 'rating-desc' | 'price-asc' | 'price-desc' | 'reviews-desc';
export type AccentTone = 'teal' | 'amber' | 'slate' | 'olive';
export type CushioningLevel = 'Hafif' | 'Dengeli' | 'Maksimum';

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  rating: number;
  reviewCount: number;
  waterproof: boolean;
  weightGrams: number;
  cushioning: CushioningLevel;
  highlights: string[];
  tradeoff: string;
  inStock: boolean;
  accentTone: AccentTone;
}

export interface FilterState {
  query: string;
  category: CategoryFilter;
  maxPrice: number | null;
  waterproofOnly: boolean;
  minRating: number;
  sortBy: SortOption;
}

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  category: 'all',
  maxPrice: null,
  waterproofOnly: false,
  minRating: 0,
  sortBy: 'rating-desc',
};

export const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'Tümü',
  kosu: 'Koşu',
  outdoor: 'Outdoor',
  gunluk: 'Günlük',
};

export const SORT_LABELS: Record<SortOption, string> = {
  'rating-desc': 'En yüksek puan',
  'price-asc': 'Fiyat: Artan',
  'price-desc': 'Fiyat: Azalan',
  'reviews-desc': 'En çok yorumlanan',
};

export function loadCatalogProducts(): Product[] {
  return rawProducts as Product[];
}

export function filterProducts(products: Product[], filters: FilterState): Product[] {
  const normalizedQuery = filters.query.trim().toLocaleLowerCase('tr-TR');

  const filtered = products.filter((product) => {
    if (filters.category !== 'all' && product.category !== filters.category) {
      return false;
    }
    if (filters.maxPrice !== null && product.price > filters.maxPrice) {
      return false;
    }
    if (filters.waterproofOnly && !product.waterproof) {
      return false;
    }
    if (filters.minRating > 0 && product.rating < filters.minRating) {
      return false;
    }
    if (normalizedQuery.length > 0) {
      const searchable = [product.name, product.brand, ...product.highlights]
        .join(' ')
        .toLocaleLowerCase('tr-TR');
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'price-asc':
        return a.price - b.price;
      case 'price-desc':
        return b.price - a.price;
      case 'reviews-desc':
        return b.reviewCount - a.reviewCount;
      case 'rating-desc':
      default:
        return b.rating - a.rating || b.reviewCount - a.reviewCount;
    }
  });
}

const tryFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 0,
});

export function formatPriceTRY(price: number): string {
  return tryFormatter.format(price);
}
