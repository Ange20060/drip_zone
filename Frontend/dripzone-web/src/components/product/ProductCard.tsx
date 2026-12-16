import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatXof } from '../../lib/format'
import type { Product } from '../../types/api'
import { useCart } from '../../features/cart/cart-context'
import { useWishlist } from '../../features/wishlist/WishlistContext'
import { HeartIcon } from '../ui/icons'

export function ProductCard({ product }: { product: Product }) {
  const cart = useCart()
  const [added, setAdded] = useState(false)
  const wishlist = useWishlist()
  const favorite = wishlist.has(product.id)
  const image = product.images.find((item) => item.urls?.md || item.urls?.thumb || item.urls?.lg)
  const secondaryImage = product.images.find((item) => item !== image && (item.urls?.md || item.urls?.thumb || item.urls?.lg))
  const imageUrl = image?.urls?.md ?? image?.urls?.thumb ?? image?.urls?.lg
  const prices = product.variants.map((variant) => variant.price_xof)
  const min = prices.length ? Math.min(...prices) : product.price_from
  const varies = prices.length > 0 && Math.max(...prices) > Math.min(...prices)

  return (
    <article className="product-card">
      <div className="product-card-image">
        <Link to={`/products/${product.slug}`} className="product-card-link group" aria-label={`Découvrir ${product.name}`}>
          {product.is_featured && <span className="product-card-stamp">Produit vedette <i aria-hidden="true">✳</i></span>}
          {imageUrl ? (
            <>
              <img src={imageUrl} srcSet={[
                image?.urls?.thumb && `${image.urls.thumb} 320w`,
                image?.urls?.md && `${image.urls.md} 800w`,
                image?.urls?.lg && `${image.urls.lg} 1600w`,
              ].filter(Boolean).join(', ')} sizes="(min-width: 1024px) 25vw, 50vw" width={image?.width ?? undefined}
              height={image?.height ?? undefined} alt={image?.alt ?? product.name} loading="lazy" decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              {secondaryImage && <img src={secondaryImage.urls?.md ?? secondaryImage.urls?.thumb ?? secondaryImage.urls?.lg} alt="" loading="lazy" decoding="async" className="product-card-photo-secondary h-full w-full object-cover" />}
            </>
          ) : <div className="flex h-full items-center justify-center font-impact text-sm uppercase tracking-widest text-ink/40">Photo à venir</div>}
          <span className="product-card-cta">Voir la pièce <i aria-hidden="true">↗</i></span>
        </Link>
        <button type="button" className={`product-card-favorite${favorite ? ' is-active' : ''}`} aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={favorite}
          onClick={() => wishlist.toggle({ id: product.id, slug: product.slug })}><HeartIcon filled={favorite} /></button>
      </div>
      <Link to={`/products/${product.slug}`} className="product-card-info">
        <div className="product-card-meta">{product.brand && <span>{product.brand.name}</span>}<AvailabilityBadge value={product.availability} /></div>
        <h3 className="product-card-name">{product.name}</h3>
        {min !== null && <p className="product-card-price">{varies && <span className="text-ink/60">Dès </span>}{formatXof(min)}</p>}
      </Link>
      {product.variants.length === 1 ? (
        <div className="product-card-quick-add">
          <button type="button" disabled={product.variants[0].availability === 'unavailable'} onClick={() => {
            const variant = product.variants[0]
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
          }}>{product.variants[0].availability === 'unavailable' ? 'Indisponible' : added ? 'Ajouté ✓' : 'Ajouter au panier +'}</button>
          {added && <Link to="/cart" aria-label={`Voir le panier, ${cart.count} article${cart.count > 1 ? 's' : ''}`}>Voir panier ({cart.count})</Link>}
        </div>
      ) : (
        <Link className="product-card-quick-add product-card-options-link" to={`/products/${product.slug}`}>Choisir les options <span aria-hidden="true">↗</span></Link>
      )}
    </article>
  )
}

function AvailabilityBadge({ value }: { value: Product['availability'] }) {
  const labels: Record<Product['availability'], string> = {
    in_stock: 'Disponible', available: 'Disponible', pre_order: 'Disponible sur commande', unavailable: 'Indisponible', hybrid: 'Disponible',
  }
  return <span className={`product-availability is-${value}`}>{labels[value]}</span>
}
