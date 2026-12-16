import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { formatXof, unique } from '../../lib/format'
import { ApiError } from '../../services/api'
import { catalogApi } from '../../services/catalog'
import type { Product } from '../../types/api'
import { useCart } from '../cart/cart-context'

function AvailabilityBadge({ value }: { value: string | null | undefined }) {
  const labels: Record<string, string> = {
    in_stock: 'Disponible',
    available: 'Disponible',
    low_stock: 'Stock limité',
    pre_order: 'Sur commande',
    unavailable: 'Indisponible',
  }

  if (!value) return null

  return (
    <span className="text-sm text-ink/70">
      {labels[value] ?? value}
    </span>
  )
}

export function ProductPage() {
  const { slug = '' } = useParams()
  const query = useQuery({ queryKey: ['product', slug], queryFn: ({ signal }) => catalogApi.product(slug, signal) })

  if (query.isPending) return <div className="mx-auto max-w-7xl animate-pulse px-4 py-10 lg:px-8"><div className="aspect-[4/5] max-w-xl bg-ink/5" /></div>
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="font-display text-4xl">Produit introuvable</h1>
          <Link to="/shop" className="btn mt-6 inline-flex">Retour à la boutique</Link>
        </div>
      )
    }
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p>Impossible de charger ce produit.</p>
        <button type="button" className="btn mt-4" onClick={() => query.refetch()}>Réessayer</button>
      </div>
    )
  }
  return <ProductView key={query.data.id} product={query.data} />
}

function ProductView({ product }: { product: Product }) {
  useDocumentTitle(product.name)
  const cart = useCart()
  const { variants, images } = product

  const colors = useMemo(() => unique(variants.map((v) => v.color)), [variants])
  const [color, setColor] = useState<string | null>(colors[0] ?? null)
  const [size, setSize] = useState<string | null>(null)
  const [imageIndex, setImageIndex] = useState(0)
  const [addedToCart, setAddedToCart] = useState(false)

  const pool = colors.length ? variants.filter((v) => v.color === color) : variants
  const sizes = unique(pool.map((v) => v.size))
  const variant = sizes.length === 0 ? pool[0] : pool.find((v) => v.size === size)

  const image = images[imageIndex]
  const imageUrl = image?.urls?.lg ?? image?.urls?.md ?? image?.urls?.thumb
  const prices = variants.map((v) => v.price_xof)
  const varies = prices.length > 0 && Math.max(...prices) > Math.min(...prices)

  const pickSize = (s: string) => {
    setSize(s)
    const v = pool.find((x) => x.size === s)
    const idx = images.findIndex((i) => i.variant_id !== null && i.variant_id === v?.id)
    if (idx >= 0) setImageIndex(idx)
  }

  return (
    <div className="product-detail mx-auto">
      <nav aria-label="Fil d’Ariane" className="mb-6 text-sm text-ink/60">
        <Link to="/shop" className="hover:underline">Shop</Link>
        {product.category && <> / <Link to={`/shop?category=${product.category.slug}`} className="hover:underline">{product.category.name}</Link></>}
      </nav>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <div className="product-gallery aspect-[4/5]">
            {imageUrl ? (
              <img
                src={imageUrl}
                srcSet={[
                  image?.urls?.thumb && `${image.urls.thumb} 320w`,
                  image?.urls?.md && `${image.urls.md} 800w`,
                  image?.urls?.lg && `${image.urls.lg} 1600w`,
                ].filter(Boolean).join(', ')}
                sizes="(min-width: 1024px) 50vw, 100vw"
                width={image?.width ?? undefined} height={image?.height ?? undefined}
                alt={image.alt ?? product.name} className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center font-impact text-sm uppercase tracking-widest text-ink/40">Photo à venir</div>
            )}
          </div>
          {images.length > 1 && (
            <ul className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((img, i) => (img.urls?.thumb || img.urls?.md || img.urls?.lg) && (
                <li key={i} className="shrink-0">
                  <button type="button" onClick={() => setImageIndex(i)} aria-label={`Voir l’image ${i + 1}`} aria-current={i === imageIndex}
                    className={`block h-20 w-16 overflow-hidden border ${i === imageIndex ? 'border-ink' : 'border-transparent'}`}>
                    <img src={img.urls?.thumb ?? img.urls?.md ?? img.urls?.lg} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="product-info lg:sticky lg:top-24 lg:self-start">
          {product.brand && <p className="text-sm uppercase tracking-wider text-ink/60">{product.brand.name}</p>}
          <h1 className="mt-1 font-display text-4xl leading-tight lg:text-5xl">{product.name}</h1>

          <p className="mt-4 text-2xl">
            {variant ? formatXof(variant.price_xof)
              : product.price_from !== null && <>{varies && <span className="text-base text-ink/60">À partir de </span>}{formatXof(product.price_from)}</>}
          </p>
          <div className="mt-2"><AvailabilityBadge value={variant ? variant.availability : product.availability} /></div>

          {colors.length > 0 && (
            <div className="mt-8">
              <p className="mb-2 font-impact text-sm font-bold uppercase tracking-[0.14em]">Couleur : <span className="font-normal normal-case tracking-normal">{color}</span></p>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <button key={c} type="button" className="chip" aria-pressed={c === color}
                    onClick={() => { setColor(c); setSize(null) }}>{c}</button>
                ))}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 font-impact text-sm font-bold uppercase tracking-[0.14em]">Taille</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const v = pool.find((x) => x.size === s)
                  return (
                    <button key={s} type="button" className="chip" aria-pressed={s === size}
                      disabled={v?.availability === 'unavailable'} onClick={() => pickSize(s)}>{s}</button>
                  )
                })}
              </div>
              {!variant && <p className="mt-2 text-sm text-ink/60">Choisis une taille pour voir la disponibilité.</p>}
            </div>
          )}

          {variant?.availability === 'pre_order' && (
            <p className="mt-6 border-l-2 border-earth pl-3 text-sm">
              Article sur commande :{' '}
              {variant.lead_days ? `délai estimé d’environ ${variant.lead_days} jours.` : 'le délai est confirmé après vérification auprès du fournisseur.'}
            </p>
          )}

          <button
            type="button"
            className="btn mt-8 w-full"
            disabled={!variant || variant.availability === 'unavailable'}
            onClick={() => {
              if (!variant) return
              cart.addItem({
                variantId: variant.id,
                productName: product.name,
                productSlug: product.slug,
                sku: variant.sku,
                size: variant.size,
                color: variant.color,
                unitPriceXof: variant.price_xof,
                imageUrl: image?.urls?.thumb ?? null,
                preorder: variant.availability === 'pre_order',
              })
              setAddedToCart(true)
            }}
          >
            {!variant ? 'Choisis une taille' : variant.availability === 'unavailable' ? 'Indisponible' : addedToCart ? 'Ajouter à nouveau' : 'Ajouter au panier'}
          </button>
          {addedToCart && <Link to="/cart" className="mt-3 inline-flex text-sm font-medium underline underline-offset-4">Voir le panier · {cart.count} article(s)</Link>}

          <dl className="mt-8 space-y-2 border-t border-ink/10 pt-6 text-sm">
            {variant && <div className="flex gap-2"><dt className="text-ink/60">SKU</dt><dd>{variant.sku}</dd></div>}
            <div className="flex gap-2"><dt className="text-ink/60">Livraison</dt><dd>Frais calculés selon ta zone au moment de la commande.</dd></div>
          </dl>

          {product.description && <p className="mt-6 whitespace-pre-line text-sm leading-relaxed">{product.description}</p>}
        </div>
      </div>
    </div>
  )
}
