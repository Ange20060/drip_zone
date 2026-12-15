import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'
import { useWishlist } from './WishlistContext'

export function WishlistPage() {
  useDocumentTitle('Mes favoris')
  const wishlist = useWishlist()
  const products = useQueries({
    queries: wishlist.entries.map((entry) => ({
      queryKey: ['wishlist-product', entry.slug],
      queryFn: ({ signal }: { signal: AbortSignal }) => catalogApi.product(entry.slug, signal),
      staleTime: 60_000,
    })),
  })
  const savedProducts = products.flatMap((query) => query.data ? [query.data] : [])
  const loading = products.some((query) => query.isPending)

  return (
    <main className="wishlist-page">
      <header className="wishlist-heading">
        <p className="section-kicker">Avenue229 / ta sélection personnelle</p>
        <h1>Les pièces<br /><em>qui te ressemblent.</em></h1>
        <p>{wishlist.count} favori{wishlist.count > 1 ? 's' : ''} gardé{wishlist.count > 1 ? 's' : ''} pour plus tard.</p>
      </header>
      {loading && <div className="product-grid">{Array.from({ length: 2 }, (_, index) => <div className="aspect-[4/5] animate-pulse bg-ink/5" key={index} />)}</div>}
      {!loading && savedProducts.length > 0 && <div className="product-grid">{savedProducts.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
      {!loading && savedProducts.length === 0 && (
        <div className="wishlist-empty"><span aria-hidden="true">♡</span><p>Ta sélection est encore vide.</p><Link className="btn" to="/shop">Explorer le shop</Link></div>
      )}
    </main>
  )
}
