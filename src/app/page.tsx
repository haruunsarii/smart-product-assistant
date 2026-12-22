import { CatalogShell } from '@/components/CatalogShell';
import { loadCatalogProducts } from '@/lib/catalog';

export default function HomePage() {
  const initialProducts = loadCatalogProducts();
  return <CatalogShell initialProducts={initialProducts} />;
}
