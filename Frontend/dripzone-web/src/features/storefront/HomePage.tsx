import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'

export function HomePage() {
  useDocumentTitle()
  const featured = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: ({ signal }) => catalogApi.products({ featured: true, per_page: 4, sort: 'newest' }, signal),
  })

  return (
    <>
      <section className="home-hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> Avenue229 <span>/</span> culture streetwear</p>
          <h1 className="hero-title"><span>Fais parler</span><em>ton drip.</em></h1>
          <p className="hero-description">
            La rue a ses codes. Drip Zone a les siens.
            Trouve les pièces qui racontent ta propre histoire.
          </p>
          <div className="hero-actions">
            <Link to="/shop" className="btn">Entrer dans le shop <span aria-hidden="true">↗</span></Link>
            <Link to="/shop?sort=newest" className="hero-link">Voir les nouveautés <span aria-hidden="true">↗</span></Link>
          </div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="mascot-stage">
            <span className="mascot-number">229</span>
            <span className="mascot-serial">Mascotte officielle / 01</span>
            <div className="mascot-medallion" />
            <img className="hero-mascot" src="/brand-mascot.png" alt="" width={386} height={379} />
            <span className="mascot-spark mascot-spark-one" aria-hidden="true">✳</span>
            <span className="mascot-spark mascot-spark-two" aria-hidden="true">✦</span>
            <span className="hero-caption"><strong>Avenue229</strong>Fais parler ton drip</span>
          </div>
        </div>
      </section>

      <div className="marquee" aria-label="Style, mouvement et culture">
        <div className="marquee-track" aria-hidden="true">
          {Array.from({ length: 2 }, (_, row) => (
            <div className="flex" key={row}>
              {['Le style en mouvement', 'Avenue229', 'Choisis ta voie', 'Drip Zone'].map((label) => (
                <span className="marquee-item" key={`${row}-${label}`}>{label}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {featured.data && featured.data.data.length > 0 && (
        <section className="home-section">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Sélection du moment / 01</p>
              <h2 className="section-title">The Drop</h2>
            </div>
            <Link to="/shop" className="text-arrow">Toute la sélection <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="product-grid">
            {featured.data.data.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <section className="category-section">
        <div className="home-section">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Trouve ton terrain</p>
              <h2 className="section-title">Porte ta vision.</h2>
            </div>
          </div>
          <div className="category-grid">
            <Link to="/shop?category=sneakers" className="category-tile">
              <span className="category-tile-content">
                <span><small>01 / La démarche</small><strong>Sneakers</strong></span>
                <span className="category-tile-arrow" aria-hidden="true">↗</span>
              </span>
            </Link>
            <Link to="/shop?category=clothing" className="category-tile">
              <span className="category-tile-content">
                <span><small>02 / La silhouette</small><strong>Clothing</strong></span>
                <span className="category-tile-arrow" aria-hidden="true">↗</span>
              </span>
            </Link>
            <Link to="/shop?category=accessories" className="category-tile">
              <span className="category-tile-content">
                <span><small>03 / Le détail</small><strong>Accessoires</strong></span>
                <span className="category-tile-arrow" aria-hidden="true">↗</span>
              </span>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
