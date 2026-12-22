'use client';

import {
  CATEGORY_LABELS,
  formatPriceTRY,
  type Product,
} from '@/lib/catalog';

interface ProductCardProps {
  product: Product;
  isSelected: boolean;
  onToggleSelect: (productId: string) => void;
}

export function ProductCard({
  product,
  isSelected,
  onToggleSelect,
}: ProductCardProps) {
  return (
    <article
      className={`product-card${isSelected ? ' product-card--selected' : ''}`}
    >
      <div className="card-top">
        <div
          className={`card-visual card-visual--${product.accentTone}`}
          aria-hidden="true"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 17h18v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2z" />
            <path d="M4 17l2-8 4 2 3-5 4 5c2.2.8 4 2.4 4 6" />
          </svg>
        </div>

        <div className="card-heading">
          <div className="card-brand-row">
            <span className="brand-name">{product.brand}</span>
            <span className="mini-badge">
              {CATEGORY_LABELS[product.category]}
            </span>
            {product.waterproof && (
              <span className="mini-badge mini-badge--waterproof">
                Su geçirmez
              </span>
            )}
            {!product.inStock && (
              <span className="mini-badge mini-badge--out">Tükendi</span>
            )}
          </div>
          <h3 className="product-title">{product.name}</h3>
        </div>
      </div>

      <div className="price-rating-row">
        <div className="product-price">{formatPriceTRY(product.price)}</div>
        <div className="rating-text">
          ★ {product.rating.toFixed(1)}{' '}
          <span>({product.reviewCount} yorum)</span>
        </div>
      </div>

      <div className="spec-row">
        <span className="spec-item">{product.weightGrams} g</span>
        <span className="spec-item">Yastıklama: {product.cushioning}</span>
        <span className="spec-item">
          {product.waterproof ? 'Su geçirmez' : 'Nefes alan file'}
        </span>
      </div>

      <ul className="highlight-list">
        {product.highlights.map((item) => (
          <li key={item}>
            <span className="highlight-dot" aria-hidden="true">
              •
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <p className="tradeoff-note">
        <strong>Not:</strong> {product.tradeoff}
      </p>

      <button
        type="button"
        className={`compare-btn${isSelected ? ' compare-btn--selected' : ''}`}
        aria-pressed={isSelected}
        onClick={() => onToggleSelect(product.id)}
      >
        {isSelected ? 'Seçildi · Çıkar' : 'Karşılaştırmaya Ekle'}
      </button>
    </article>
  );
}
