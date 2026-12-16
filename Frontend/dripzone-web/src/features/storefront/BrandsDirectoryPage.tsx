import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { ProductCard } from '../../components/product/ProductCard'
import { catalogApi } from '../../services/catalog'

export function BrandsDirectoryPage() {
  useDocumentTitle('Brands')
  const brands = useQuery({ queryKey: ['brands'], queryFn: ({ signal }) => catalogApi.brands(signal), staleTime: 300_000 })
  const products = useQuery({
    queryKey: ['products', 'brands-index'],
    queryFn: ({ signal }) => catalogApi.products({ sort: 'newest', per_page: 48 }, signal),
  })

  return (
    <main className="directory-page">
      <header className="directory-hero brands-hero">
        <p className="section-kicker">Avenue229 / sélecteur de marques</p>
        <h1>Les noms<br /><em>qui marquent.</em></h1>
        <p>Les marques qui donnent le rythme à notre sélection. Choisis un univers et trouve ta prochaine pièce.</p>
        <span className="directory-hero-stamp" aria-hidden="true">DZ<br />229</span>
      </header>

      {brands.isPending ? (
        <div className="directory-brand-grid" aria-label="Chargement des marques">
          {Array.from({ length: 6 }, (_, index) => <div className="directory-brand-skeleton" key={index} />)}
        </div>
      ) : brands.isError ? (
        <div className="directory-feedback"><p>Impossible de charger les marques.</p><button className="btn-outline" onClick={() => brands.refetch()}>Réessayer</button></div>
      ) : brands.data.length === 0 ? (
        <div className="directory-feedback"><p>La sélection de marques arrive bientôt.</p><Link className="btn" to="/shop">Voir toutes les pièces</Link></div>
      ) : (
        <section className="directory-brand-grid" aria-label="Toutes les marques">
          {brands.data.map((brand, index) => (
            <Link className={`directory-brand-card${brand.is_own ? ' is-own' : ''}`} key={brand.slug} to={`/shop?brand=${encodeURIComponent(brand.slug)}`}>
              <span className="directory-brand-index">{String(index + 1).padStart(2, '0')} / {String(brands.data.length).padStart(2, '0')}</span>
              <span className="directory-brand-name">{brand.name}</span>
              <span className="directory-brand-action">Explorer la sélection <i aria-hidden="true">↗</i></span>
            </Link>
          ))}
        </section>
      )}

      <section className="directory-products" aria-labelledby="directory-products-title">
        <div className="directory-footer-link">
          <span className="section-kicker">La sélection Drip Zone</span>
          <Link to="/shop" className="text-arrow">Tous les produits <span aria-hidden="true">↗</span></Link>
        </div>
        <h2 id="directory-products-title" className="font-display text-4xl">Les pièces du moment.</h2>
        {products.isPending && <div className="product-grid">{Array.from({ length: 4 }, (_, index) => <div className="aspect-[4/5] animate-pulse bg-ink/5" key={index} />)}</div>}
        {products.isError && <div className="directory-feedback"><p>Impossible de charger les produits.</p><button className="btn-outline" onClick={() => products.refetch()}>Réessayer</button></div>}
        {products.data && products.data.data.length === 0 && <div className="directory-feedback"><p>Les prochaines pièces arrivent bientôt.</p></div>}
        {products.data && products.data.data.length > 0 && <div className="product-grid">{products.data.data.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
      </section>

      <div className="directory-footer-link"><span>Une autre envie ?</span><Link to="/shop" className="text-arrow">Voir tout le shop <span aria-hidden="true">↗</span></Link></div>
    </main>
  )
}
