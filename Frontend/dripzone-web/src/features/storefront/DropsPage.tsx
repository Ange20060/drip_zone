import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { FeaturedProductCard } from '../../components/product/FeaturedProductCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'

export function DropsPage() {
  useDocumentTitle('Drops')
  const drops = useQuery({
    queryKey: ['products', 'drops'],
    queryFn: ({ signal }) => catalogApi.products({ featured: true, sort: 'newest', per_page: 12 }, signal),
  })

  return (
    <main className="drops-page">
      <header className="drops-hero">
        <div className="drops-hero-copy">
          <p className="section-kicker">Drip Zone / édition limitée à ton regard</p>
          <h1>Le prochain<br /><em>drop commence ici.</em></h1>
          <p>Les pièces mises en avant par Avenue229. Une sélection à découvrir, à porter et à faire tienne.</p>
          <a className="btn" href="#drop-selection">Découvrir le drop <span aria-hidden="true">↓</span></a>
        </div>
        <div className="drops-hero-art" aria-hidden="true"><span>DROP<br />ZONE</span><i>✳</i><small>AVENUE229 · DZ/01</small></div>
      </header>

      <section id="drop-selection" className="drops-selection">
        <div className="drops-section-heading">
          <div><p className="section-kicker">Sélection propriétaire / 01</p><h2>À l’affiche</h2></div>
          <span>Les pièces en vedette</span>
        </div>
        {drops.isPending && <div className="product-grid">{Array.from({ length: 4 }, (_, i) => <div className="aspect-[4/5] animate-pulse bg-ink/5" key={i} />)}</div>}
        {drops.isError && <div className="directory-feedback"><p>Le drop ne peut pas être chargé pour le moment.</p><button className="btn-outline" onClick={() => drops.refetch()}>Réessayer</button></div>}
        {drops.data && drops.data.data.length === 0 && <div className="directory-feedback"><p>Le prochain drop se prépare. Découvre toutes les pièces disponibles en attendant.</p><Link className="btn" to="/shop">Explorer le shop</Link></div>}
        {drops.data && drops.data.data[0] && <div className="drops-featured-product"><FeaturedProductCard product={drops.data.data[0]} /></div>}
        {drops.data && drops.data.data.length > 1 && <div className="product-grid drops-other-products">{drops.data.data.slice(1).map((product) => <ProductCard key={product.id} product={product} />)}</div>}
      </section>
    </main>
  )
}
