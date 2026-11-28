import { Link } from 'react-router-dom'
import { formatXof } from '../../lib/format'
import type { Product } from '../../types/api'

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0]
  const prices = product.variants.map((v) => v.price_xof)
  const min = prices.length ? Math.min(...prices) : product.price_from
  const varies = prices.length > 0 && Math.max(...prices) > Math.min(...prices)

  return (
    <article>
      <Link to={`/products/${product.slug}`} className="group block">
        <div className="relative aspect-[4/5] overflow-hidden bg-pure">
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
        <div className="mt-3 space-y-1">
          {product.brand && <p className="text-xs uppercase tracking-wider text-ink/60">{product.brand.name}</p>}
          <h3 className="font-impact text-base font-bold uppercase leading-tight">{product.name}</h3>
          {min !== null && (
            <p className="text-sm">{varies && <span className="text-ink/60">dès </span>}{formatXof(min)}</p>
          )}
          <AvailabilityBadge value={product.availability} />
        </div>
      </Link>
    </article>
  )
}

function AvailabilityBadge({ value }: { value: Product['availability'] }) {
  if (value == null) return null

  return (
    <span className="inline-block text-xs uppercase tracking-wider text-ink/60">
      {String(value)}
    </span>
  )
}
