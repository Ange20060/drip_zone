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
      <section className="border-b border-ink/10">
        <div className="mx-auto max-w-7xl px-4 py-16 lg:px-8 lg:py-28">
          <p className="font-impact text-sm uppercase tracking-[0.3em] text-dz-blue">Avenue229</p>
          <h1 className="mt-4 font-impact text-6xl font-bold uppercase leading-[0.9] sm:text-8xl lg:text-9xl">
            Fais parler<br />ton drip.
          </h1>
          <p className="mt-6 max-w-md text-lg text-ink/70">Le style ne se dicte pas. Il s’affirme.</p>
          <Link to="/shop" className="btn mt-10">Explorer le shop</Link>
        </div>
      </section>

      {featured.data && featured.data.data.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 lg:px-8">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-display text-3xl lg:text-5xl">The Drop</h2>
            <Link to="/shop" className="text-sm underline">Tout voir</Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4">
            {featured.data.data.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </>
  )
}
