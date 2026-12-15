import { Link } from 'react-router-dom'
import { formatXof } from '../../lib/format'
import type { Product } from '../../types/api'

export function ProductCard({ product }: { product: Product }) {
  const image = product.images.find((item) => item.urls?.md || item.urls?.thumb || item.urls?.lg)
  const secondaryImage = product.images.find((item) => item !== image && (item.urls?.md || item.urls?.thumb || item.urls?.lg))
  const imageUrl = image?.urls?.md ?? image?.urls?.thumb ?? image?.urls?.lg
  const prices = product.variants.map((v) => v.price_xof)
  const min = prices.length ? Math.min(...prices) : product.price_from
  const varies = prices.length > 0 && Math.max(...prices) > Math.min(...prices)

  return (
    <article className="product-card">
      <Link to={`/products/${product.slug}`} className="product-card-link group">
        <div className="product-card-image">
          {product.is_featured && <span className="product-card-stamp">À l’affiche <i aria-hidden="true">✳</i></span>}
          {imageUrl ? (
            <>
              <img
                src={imageUrl}
                srcSet={[
                  image?.urls?.thumb && `${image.urls.thumb} 320w`,
                  image?.urls?.md && `${image.urls.md} 800w`,
                  image?.urls?.lg && `${image.urls.lg} 1600w`,
                ].filter(Boolean).join(', ')}
                sizes="(min-width: 1024px) 25vw, 50vw"
                width={image?.width ?? undefined}
                height={image?.height ?? undefined}
                alt={image?.alt ?? product.name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              {secondaryImage && (
                <img
                  src={secondaryImage.urls?.md ?? secondaryImage.urls?.thumb ?? secondaryImage.urls?.lg}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="product-card-photo-secondary h-full w-full object-cover"
                />
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center font-impact text-sm uppercase tracking-widest text-ink/40">
              Photo à venir
            </div>
          )}
          <span className="product-card-cta">Voir la pièce <i aria-hidden="true">↗</i></span>
        </div>
        <div>
          <div className="product-card-meta">
            {product.brand && <span>{product.brand.name}</span>}
            <AvailabilityBadge value={product.availability} />
          </div>
          <h3 className="product-card-name">{product.name}</h3>
          {min !== null && (
            <p className="product-card-price">{varies && <span className="text-ink/60">dès </span>}{formatXof(min)}</p>
          )}
        </div>
      </Link>
    </article>
  )
}

function AvailabilityBadge({ value }: { value: Product['availability'] }) {
  if (value == null) return null

  const labels: Record<Product['availability'], string> = {
    in_stock: 'Disponible',
    pre_order: 'Sur commande',
    unavailable: 'Indisponible',
    hybrid: 'Disponible · précommande',
  }

  return (
    <span className={`product-availability is-${value}`}>
      {labels[value]}
    </span>
  )
}
