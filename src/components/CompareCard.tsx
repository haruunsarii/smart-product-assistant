'use client';

import { memo } from 'react';
import type { CompareCardData, UiCardError } from '@/lib/assistant-schema';
import { formatPriceTRY } from '@/lib/catalog';

interface CompareCardProps {
  data: CompareCardData;
}

export const CompareCard = memo(function CompareCard({ data }: CompareCardProps) {
  const [first, second] = data.items;

  return (
    <section className="compare-card" aria-label={data.title}>
      <div className="compare-header">
        <h4 className="compare-title">{data.title}</h4>
        <span className="compare-badge">
          Zod OK · temp {data.temperature.toFixed(1)}
        </span>
      </div>

      <div className="compare-pair">
        {[first, second].map((item) => {
          const isWinner = item.id === data.winnerId;
          return (
            <div
              key={item.id}
              className={`compare-item-head${
                isWinner ? ' compare-item-head--winner' : ''
              }`}
            >
              <div className="compare-item-meta">
                <span className="compare-brand">{item.brand}</span>
                {isWinner && (
                  <span className="winner-badge">Öne Çıkan</span>
                )}
              </div>
              <div className="compare-item-name">{item.name}</div>
              <div className="compare-item-price">
                {formatPriceTRY(item.price)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="compare-table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Özellik
              </th>
              <th scope="col">{first.brand}</th>
              <th scope="col">{second.brand}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Fiyat</th>
              <td>{formatPriceTRY(first.price)}</td>
              <td>{formatPriceTRY(second.price)}</td>
            </tr>
            <tr>
              <th scope="row">Puan</th>
              <td>
                ★ {first.rating.toFixed(1)} ({first.reviewCount})
              </td>
              <td>
                ★ {second.rating.toFixed(1)} ({second.reviewCount})
              </td>
            </tr>
            <tr>
              <th scope="row">Ağırlık</th>
              <td>{first.weightGrams} g</td>
              <td>{second.weightGrams} g</td>
            </tr>
            <tr>
              <th scope="row">Su Geçirmez</th>
              <td>{first.waterproof ? 'Evet' : 'Hayır'}</td>
              <td>{second.waterproof ? 'Evet' : 'Hayır'}</td>
            </tr>
            <tr>
              <th scope="row">Yastıklama</th>
              <td>{first.cushioning}</td>
              <td>{second.cushioning}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="compare-notes">
        {[first, second].map((item) => (
          <div key={`note-${item.id}`} className="compare-note-item">
            <div className="compare-note-name">{item.name}</div>
            <p className="compare-note-line">
              <strong className="note-pro">Artı:</strong> {item.pro}
            </p>
            <p className="compare-note-line">
              <strong className="note-con">Eksi:</strong> {item.con}
            </p>
            <p className="compare-note-line">
              <strong>Uygun:</strong> {item.bestFor}
            </p>
          </div>
        ))}
      </div>

      <div className="compare-verdict">
        <strong>Özet Öneri:</strong> {data.winnerReason}
      </div>
    </section>
  );
});

interface CompareCardFallbackProps {
  error: UiCardError;
}

export const CompareCardFallback = memo(function CompareCardFallback({
  error,
}: CompareCardFallbackProps) {
  return (
    <section className="fallback-card" role="status" aria-label="Şema fallback uyarısı">
      <div className="fallback-title">
        Güvenli Fallback · Şema Doğrulanamadı
      </div>
      <p className="fallback-text">
        Model çıktısı çalışma zamanı <code>Zod</code> kontrolünden geçemediği
        için <code>&lt;CompareCard /&gt;</code> bileşeni çizilmedi ve arayüz
        güvenli biçimde korundu.
      </p>
      <p className="fallback-summary">
        <strong>Hata:</strong> {error.summary}
      </p>
      <details className="fallback-details">
        <summary>Ham bozuk JSON önizlemesi</summary>
        <pre className="fallback-pre">{error.rawPreview}</pre>
      </details>
    </section>
  );
});
