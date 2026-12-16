import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { FeaturedProductCard } from '../../components/product/FeaturedProductCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'

export function DropsPage() {
  useDocumentTitle('Drip')
  const drops = useQuery({
    queryKey: ['products', 'drops'],
    queryFn: ({ signal }) => catalogApi.products({ sort: 'newest', per_page: 48 }, signal),
  })
  const featured = drops.data?.data.find((product) => product.is_featured)
  const remaining = drops.data?.data.filter((product) => product.id !== featured?.id) ?? []

  return (
    <main className="drops-page">
      <header className="drops-hero">
        <div className="drops-hero-copy">
          <p className="section-kicker">Drip Zone / édition limitée à ton regard</p>
          <h1>Le prochain<br /><em>drip commence ici.</em></h1>
          <p>Les pièces mises en avant par Avenue229. Une sélection à découvrir, à porter et à faire tienne.</p>
          <a className="btn" href="#drop-selection">Découvrir le drip <span aria-hidden="true">↓</span></a>
        </div>
        <div className="drops-hero-art" aria-hidden="true"><span>DRIP<br />ZONE</span><i>✳</i><small>AVENUE229 · DZ/01</small></div>
      </header>

      <section id="drop-selection" className="drops-selection">
        <div className="drops-section-heading">
          <div><p className="section-kicker">Sélection propriétaire / 01</p><h2>À l’affiche</h2></div>
          <span>Les pièces en vedette</span>
        </div>
        {drops.isPending && <div className="product-grid">{Array.from({ length: 4 }, (_, i) => <div className="aspect-[4/5] animate-pulse bg-ink/5" key={i} />)}</div>}
        {drops.isError && <div className="directory-feedback"><p>La sélection Drip Zone ne peut pas être chargée pour le moment.</p><button className="btn-outline" onClick={() => drops.refetch()}>Réessayer</button></div>}
        {drops.data && drops.data.data.length === 0 && <div className="directory-feedback"><p>La prochaine sélection Drip Zone se prépare. Découvre toutes les pièces disponibles en attendant.</p><Link className="btn" to="/shop">Explorer le shop</Link></div>}
        {featured && <div className="drops-featured-product"><FeaturedProductCard product={featured} /></div>}
        {remaining.length > 0 && <div className="product-grid drops-other-products">{remaining.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
      </section>
    </main>
  )
}
