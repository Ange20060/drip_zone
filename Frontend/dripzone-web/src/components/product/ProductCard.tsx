import { Link } from 'react-router-dom'
import { formatXof } from '../../lib/format'
import type { Product } from '../../types/api'

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0]
  const prices = product.variants.map((v) => v.price_xof)
  const min = prices.length ? Math.min(...prices) : product.price_from
  const varies = prices.length > 0 && Math.max(...prices) > Math.min(...prices)

  return (
    <article className="product-card">
      <Link to={`/products/${product.slug}`} className="product-card-link group">
        <div className="product-card-image">
          {image?.urls ? (
            <img
              src={image.urls.md}
              srcSet={`${image.urls.thumb} 400w, ${image.urls.md} 800w`}
              sizes="(min-width: 1024px) 25vw, 50vw"
              width={image.width ?? undefined}
              height={image.height ?? undefined}
              alt={image.alt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full items-center justify-center font-impact text-sm uppercase tracking-widest text-ink/40">
              Photo à venir
            </div>
          )}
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

  return (
    <span className="inline-block text-[9px] uppercase tracking-wider text-ink/60">
      {String(value)}
    </span>
  )
}
