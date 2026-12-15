import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ProductCard } from '../../components/product/ProductCard'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'
import { formatXof } from '../../lib/format'
import { useCart } from '../cart/cart-context'

export function HomePage() {
  useDocumentTitle()
  const cart = useCart()
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [addedToCart, setAddedToCart] = useState(false)
  const featured = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: ({ signal }) => catalogApi.products({ featured: true, per_page: 4, sort: 'newest' }, signal),
  })
  const campaignProduct = featured.data?.data[0]
  const campaignImage = campaignProduct?.images.find((image) => image.urls?.lg || image.urls?.md || image.urls?.thumb)
  const campaignImageUrl = campaignImage?.urls?.lg ?? campaignImage?.urls?.md ?? campaignImage?.urls?.thumb
  const campaignVariant = campaignProduct?.variants.find((variant) => String(variant.id) === selectedVariantId)

  useEffect(() => {
    setSelectedVariantId('')
    setAddedToCart(false)
  }, [campaignProduct?.id])

  function addFeaturedToCart() {
    if (!campaignProduct || !campaignVariant || campaignVariant.availability === 'unavailable') return
    cart.addItem({
      variantId: campaignVariant.id,
      productName: campaignProduct.name,
      productSlug: campaignProduct.slug,
      sku: campaignVariant.sku,
      size: campaignVariant.size,
      color: campaignVariant.color,
      unitPriceXof: campaignVariant.price_xof,
      imageUrl: campaignImage?.urls?.thumb ?? campaignImageUrl ?? null,
      preorder: campaignVariant.availability === 'pre_order',
    })
    setAddedToCart(true)
  }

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
          {campaignProduct && (
            <div className="hero-featured-buy" aria-label="Achat rapide du produit mis en avant">
              <div className="hero-featured-heading">
                <span>La pièce à l’affiche</span>
                <span>{campaignVariant ? formatXof(campaignVariant.price_xof) : campaignProduct.price_from !== null ? `Dès ${formatXof(campaignProduct.price_from)}` : ''}</span>
              </div>
              <p className="hero-featured-name">{campaignProduct.name}</p>
              {campaignProduct.variants.length > 0 && (
                <label className="hero-featured-select-label" htmlFor="featured-variant">Choisis ta taille ou ta variante</label>
              )}
              {campaignProduct.variants.length > 0 && (
                <select id="featured-variant" className="hero-featured-select" value={selectedVariantId} onChange={(event) => { setSelectedVariantId(event.target.value); setAddedToCart(false) }}>
                  <option value="">Sélectionner une variante</option>
                  {campaignProduct.variants.map((variant) => (
                    <option key={variant.id} value={variant.id} disabled={variant.availability === 'unavailable'}>
                      {[variant.size, variant.color].filter(Boolean).join(' · ') || variant.sku}
                      {variant.availability === 'unavailable' ? ' — Indisponible' : variant.availability === 'pre_order' ? ' — Sur commande' : ''}
                    </option>
                  ))}
                </select>
              )}
              <div className="hero-featured-actions">
                <button className="hero-featured-add" type="button" onClick={addFeaturedToCart} disabled={!campaignVariant || campaignVariant.availability === 'unavailable'}>
                  Ajouter au panier <span aria-hidden="true">↗</span>
                </button>
                <Link to={`/products/${campaignProduct.slug}`} className="hero-featured-details">Détails</Link>
              </div>
              {addedToCart && <p className="hero-featured-confirmation" role="status">Ajouté au panier · <Link to="/cart">Voir mon panier ({cart.count})</Link></p>}
            </div>
          )}
          <div className="hero-edition-note"><span>01 / 229</span><span>Le style en mouvement</span></div>
        </div>

        <div className="hero-visual" role="group" aria-label={campaignProduct ? `À l’affiche : ${campaignProduct.name}` : 'La mascotte Drip Zone'}>
          <div className="mascot-stage">
            <span className="mascot-number" aria-hidden="true">229</span>
            <span className="mascot-serial">{campaignProduct ? 'Pièce à l’affiche / 01' : 'Mascotte officielle / 01'}</span>
            <div className="mascot-medallion" />
            {campaignImageUrl && campaignProduct ? (
              <Link className="hero-product-link" to={`/products/${campaignProduct.slug}`} aria-label={`Découvrir ${campaignProduct.name}`}>
                <img className="hero-campaign-product" src={campaignImageUrl} alt={campaignImage?.alt ?? campaignProduct.name} fetchPriority="high" />
                <span className="hero-product-caption">À l’affiche <i aria-hidden="true">↗</i></span>
              </Link>
            ) : <img className="hero-mascot" src="/brand-mascot.png" alt="" width={386} height={379} />}
            <img className="hero-mascot-seal" src="/brand-mascot.png" alt="" width={386} height={379} />
            <span className="mascot-spark mascot-spark-one" aria-hidden="true">✳</span>
            <span className="mascot-spark mascot-spark-two" aria-hidden="true">✦</span>
            <span className="hero-caption"><strong>Avenue229</strong>{campaignProduct?.name ?? 'Fais parler ton drip'}</span>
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
              <h2 className="section-title">À l’affiche</h2>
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
      <section className="home-brand-note">
        <div className="home-brand-note-mark"><img src="/brand-mascot.png" alt="" width={386} height={379} loading="lazy" /></div>
        <div className="home-brand-note-copy">
          <p className="section-kicker">Avenue229 / l’esprit Drip Zone</p>
          <h2>Ton style.<br /><em>Tes règles.</em></h2>
          <p>Des sneakers au détail qui change tout, Drip Zone rassemble des pièces pour celles et ceux qui avancent à leur propre rythme.</p>
          <Link to="/about" className="text-arrow">Découvrir notre univers <span aria-hidden="true">↗</span></Link>
        </div>
        <span className="home-brand-note-index" aria-hidden="true">DZ / 229</span>
      </section>
    </>
  )
}
