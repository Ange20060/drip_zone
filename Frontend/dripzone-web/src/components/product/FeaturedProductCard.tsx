import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { formatXof } from '../../lib/format'
import type { Product } from '../../types/api'
import { useCart } from '../../features/cart/cart-context'
import { useWishlist } from '../../features/wishlist/WishlistContext'
import { HeartIcon } from '../ui/icons'

const SWATCHES: Record<string, string> = {
  noir: '#151515', black: '#151515', blanc: '#f4f1e9', white: '#f4f1e9',
  bleu: '#245bff', 'bleu marine': '#101b35', navy: '#101b35', rouge: '#a43f35', red: '#a43f35',
  vert: '#42664d', green: '#42664d', beige: '#c6aa85', marron: '#75452f', brown: '#75452f',
  gris: '#85858a', grey: '#85858a', gray: '#85858a', rose: '#cb8b9a', orange: '#c87938', jaune: '#d5b443',
}

function swatchFor(color: string) {
  return SWATCHES[color.trim().toLocaleLowerCase('fr')] ?? '#9d9b96'
}

export function FeaturedProductCard({ product }: { product: Product }) {
  const cart = useCart()
  const wishlist = useWishlist()
  const colors = useMemo(() => [...new Set(product.variants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))], [product.variants])
  const sizes = useMemo(() => [...new Set(product.variants.map((variant) => variant.size).filter((size): size is string => Boolean(size)))], [product.variants])
  const [selectedColor, setSelectedColor] = useState(colors.length === 1 ? colors[0] : '')
  const [selectedSize, setSelectedSize] = useState(sizes.length === 1 ? sizes[0] : '')
  const [imageIndex, setImageIndex] = useState(0)
  const [added, setAdded] = useState(false)
  const images = product.images.filter((image) => image.urls?.lg || image.urls?.md || image.urls?.thumb)
  const image = images[imageIndex]
  const imageUrl = image?.urls?.lg ?? image?.urls?.md ?? image?.urls?.thumb
  const hoverImage = images.length > 1 ? images[(imageIndex + 1) % images.length] : undefined
  const hoverImageUrl = hoverImage?.urls?.lg ?? hoverImage?.urls?.md ?? hoverImage?.urls?.thumb
  const matchingVariants = product.variants.filter((variant) =>
    (!colors.length || variant.color === selectedColor) && (!sizes.length || variant.size === selectedSize),
  )
  const variant = matchingVariants.length === 1
    && (colors.length <= 1 || Boolean(selectedColor))
    && (sizes.length <= 1 || Boolean(selectedSize))
    ? matchingVariants[0]
    : undefined
  const favorite = wishlist.has(product.id)

  function showVariantImage(variantId?: number) {
    if (!variantId) return
    const index = images.findIndex((item) => item.variant_id === variantId)
    if (index >= 0) setImageIndex(index)
  }

  useEffect(() => {
    setSelectedColor(colors.length === 1 ? colors[0] : '')
    setSelectedSize(sizes.length === 1 ? sizes[0] : '')
    setImageIndex(0)
    setAdded(false)
  }, [product.id, colors, sizes])

  function addToCart() {
    if (!variant || variant.availability === 'unavailable') return
    cart.addItem({
      variantId: variant.id,
      productName: product.name,
      productSlug: product.slug,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      unitPriceXof: variant.price_xof,
      imageUrl: image?.urls?.thumb ?? imageUrl ?? null,
      preorder: variant.availability === 'pre_order',
    })
    setAdded(true)
  }

  return (
    <article className="featured-product-card">
      <div className="featured-product-visual">
        <div className="featured-product-texture" aria-hidden="true">DZ</div>
        {imageUrl ? (
          <>
            <img className="featured-product-image featured-product-image-primary" src={imageUrl} alt={image?.alt ?? product.name} fetchPriority="high" key={imageUrl} />
            {hoverImageUrl && <img className="featured-product-image featured-product-image-secondary" src={hoverImageUrl} alt="" loading="lazy" key={hoverImageUrl} />}
          </>
        ) : <div className="featured-product-placeholder">Drip Zone / 229</div>}
        <span className="featured-product-badge"><i aria-hidden="true">✳</i> Produit vedette</span>
        <button
          type="button"
          className={`featured-product-favorite${favorite ? ' is-active' : ''}`}
          aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          aria-pressed={favorite}
          onClick={() => wishlist.toggle({ id: product.id, slug: product.slug })}
        ><HeartIcon filled={favorite} /></button>
        {images.length > 1 && (
          <div className="featured-product-gallery-controls" aria-label="Photos du produit">
            <span>{String(imageIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}</span>
            <button type="button" aria-label="Photo précédente" onClick={() => setImageIndex((index) => (index - 1 + images.length) % images.length)}>‹</button>
            <button type="button" aria-label="Photo suivante" onClick={() => setImageIndex((index) => (index + 1) % images.length)}>›</button>
          </div>
        )}
        <span className="featured-product-visual-caption">Fais parler ton drip.</span>
      </div>

      <div className="featured-product-details">
        <div className="featured-product-edition"><span>{product.brand?.name ?? 'Avenue229'}</span><span>Sélection / DZ 01</span></div>
        <p className="section-kicker">Sélection Avenue229 · Drip Zone</p>
        <h2>{product.name}</h2>
        {product.description && <p className="featured-product-description">{product.description}</p>}

        <div className="featured-product-price-row">
          <strong>{variant ? formatXof(variant.price_xof) : product.price_from !== null ? `Dès ${formatXof(product.price_from)}` : 'Prix sur demande'}</strong>
          {variant && <span>{variant.availability === 'pre_order' ? 'Sur commande' : variant.availability === 'unavailable' ? 'Indisponible' : 'Disponible'}</span>}
        </div>

        {colors.length > 0 && (
          <fieldset className="featured-product-options">
            <legend>Couleurs disponibles{selectedColor && <span> · {selectedColor}</span>}</legend>
            <div className="featured-product-swatches">
              {colors.map((color) => (
                <button
                  type="button"
                  key={color}
                  className={`featured-product-swatch${selectedColor === color ? ' is-selected' : ''}`}
                  style={{ '--swatch-color': swatchFor(color) } as CSSProperties}
                  aria-label={color}
                  aria-pressed={selectedColor === color}
                  onClick={() => {
                    setSelectedColor(color)
                    setAdded(false)
                    const nextVariant = product.variants.find((item) => item.color === color && (!selectedSize || item.size === selectedSize))
                    showVariantImage(nextVariant?.id)
                  }}
                ><span /></button>
              ))}
            </div>
          </fieldset>
        )}

        {sizes.length > 0 && (
          <fieldset className="featured-product-options">
            <legend>Choisir une taille</legend>
            <div className="featured-product-sizes">
              {sizes.map((size) => {
                const sizeVariant = product.variants.find((item) => item.size === size && (!colors.length || item.color === selectedColor))
                return <button type="button" key={size} className={selectedSize === size ? 'is-selected' : ''} disabled={!sizeVariant || sizeVariant.availability === 'unavailable'} aria-pressed={selectedSize === size} onClick={() => { setSelectedSize(size); setAdded(false); showVariantImage(sizeVariant?.id) }}>{size}</button>
              })}
            </div>
          </fieldset>
        )}

        <div className="featured-product-actions">
          <button type="button" className="featured-product-add" disabled={!variant || variant.availability === 'unavailable'} onClick={addToCart}>
            <span>{added ? 'Ajouté au panier' : 'Ajouter au panier'}</span><span aria-hidden="true">↗</span>
          </button>
          <Link className="featured-product-more" to={`/products/${product.slug}`} aria-label={`Voir les détails de ${product.name}`}>Détails ↗</Link>
        </div>
        {added && <p className="featured-product-confirmation" role="status">La pièce est dans ton panier. <Link to="/cart">Voir le panier ({cart.count})</Link></p>}

        <div className="featured-product-notes"><span>Variantes actualisées</span><span>Prix en FCFA</span><span>Drip Zone · Avenue229</span></div>
      </div>
    </article>
  )
}
