import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ProductCard } from '../../components/product/ProductCard'
import { CloseIcon } from '../../components/ui/icons'
import { useCatalogFilters, toApiFilters, type Sort } from '../../hooks/useCatalogFilters'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { catalogApi } from '../../services/catalog'
import { FiltersPanel } from './FiltersPanel'

const SORT_LABELS: Record<Sort, string> = {
  newest: 'Nouveautés', price_asc: 'Prix croissant', price_desc: 'Prix décroissant', name: 'Nom A–Z',
}

export function CatalogPage() {
  const { filters, update, reset, activeCount } = useCatalogFilters()
  const [sheetOpen, setSheetOpen] = useState(false)

  const apiFilters = toApiFilters(filters)
  const products = useQuery({
    queryKey: ['products', apiFilters],
    queryFn: ({ signal }) => catalogApi.products(apiFilters, signal),
    placeholderData: keepPreviousData,
  })
  const categories = useQuery({ queryKey: ['categories'], queryFn: ({ signal }) => catalogApi.categories(signal), staleTime: 300_000 })
  const brands = useQuery({ queryKey: ['brands'], queryFn: ({ signal }) => catalogApi.brands(signal), staleTime: 300_000 })
  const facets = useQuery({ queryKey: ['facets'], queryFn: ({ signal }) => catalogApi.facets(signal), staleTime: 300_000 })

  const flatCategories = (categories.data ?? []).flatMap((c) => [c, ...c.children])
  const title = flatCategories.find((c) => c.slug === filters.category)?.name ?? 'Shop'
  useDocumentTitle(title)

  const panel = (
    <FiltersPanel filters={filters} update={update} categories={categories.data ?? []} brands={brands.data ?? []} facets={facets.data} />
  )
  const meta = products.data?.meta

  return (
    <div className="catalog-page mx-auto">
      <p className="section-kicker">Avenue229 / la sélection</p>
      <h1 className="mt-3">{title}</h1>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <CatalogSearch key={filters.q} query={filters.q} onSearch={(q) => update({ q })} />

        <button type="button" className="btn-outline lg:hidden" onClick={() => setSheetOpen(true)}>
          Filtres{activeCount > 0 && ` (${activeCount})`}
        </button>

        <label className="ml-auto flex items-center gap-2 text-sm">
          <span className="sr-only sm:not-sr-only">Trier</span>
          <select value={filters.sort} onChange={(e) => update({ sort: e.target.value as Sort })}
            className="min-h-11 border border-ink/30 bg-pure px-2">
            {(Object.keys(SORT_LABELS) as Sort[]).map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-8 flex gap-10">
        <aside className="hidden w-64 shrink-0 lg:block" aria-label="Filtres">
          {panel}
          {activeCount > 0 && <button type="button" onClick={reset} className="mt-4 text-sm underline">Réinitialiser les filtres</button>}
        </aside>

        <section className="min-w-0 flex-1" aria-live="polite" aria-busy={products.isFetching}>
          {meta && <p className="mb-4 text-sm text-ink/60">{meta.total} produit{meta.total > 1 ? 's' : ''}</p>}

          {products.isPending && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/5] animate-pulse bg-ink/5" />)}
            </div>
          )}

          {products.isError && (
            <div className="error-panel border border-ink/20 p-8 text-center">
              <p>Impossible de charger les produits. Vérifie ta connexion.</p>
              <button type="button" className="btn mt-4" onClick={() => products.refetch()}>Réessayer</button>
            </div>
          )}

          {products.data && products.data.data.length === 0 && (
            <div className="error-panel border border-ink/20 p-8 text-center">
              <p>Aucun produit ne correspond à ces critères.</p>
              <button type="button" className="btn mt-4" onClick={reset}>Réinitialiser les filtres</button>
            </div>
          )}

          {products.data && products.data.data.length > 0 && (
            <div className={`grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4 ${products.isPlaceholderData ? 'opacity-60' : ''}`}>
              {products.data.data.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}

          {meta && meta.last_page > 1 && (
            <nav aria-label="Pagination" className="mt-12 flex items-center justify-between">
              <button type="button" className="btn-outline" disabled={meta.current_page <= 1}
                onClick={() => update({ page: meta.current_page - 1 <= 1 ? undefined : meta.current_page - 1 })}>Précédent</button>
              <span className="text-sm">Page {meta.current_page} / {meta.last_page}</span>
              <button type="button" className="btn-outline" disabled={meta.current_page >= meta.last_page}
                onClick={() => update({ page: meta.current_page + 1 })}>Suivant</button>
            </nav>
          )}
        </section>
      </div>

      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filtres">
          <button className="absolute inset-0 bg-ink/50" aria-label="Fermer les filtres" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col bg-paper">
            <div className="flex items-center justify-between px-4 py-3">
              <p className="font-impact text-lg font-bold uppercase tracking-wider">Filtres</p>
              <button className="p-2" aria-label="Fermer" onClick={() => setSheetOpen(false)}><CloseIcon /></button>
            </div>
            <div className="overflow-y-auto px-4">{panel}</div>
            <div className="flex gap-3 border-t border-ink/10 p-4">
              <button type="button" className="btn-outline flex-1" onClick={reset}>Effacer</button>
              <button type="button" className="btn flex-1" onClick={() => setSheetOpen(false)}>
                Voir {meta ? `${meta.total} résultat${meta.total > 1 ? 's' : ''}` : 'les résultats'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CatalogSearch({ query, onSearch }: { query: string; onSearch: (query: string) => void }) {
  const [search, setSearch] = useState(query)

  return (
    <form
      role="search"
      className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-auto"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(search.trim())
      }}
    >
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Rechercher un produit, une marque, un SKU"
        aria-label="Rechercher"
        maxLength={80}
        className="min-h-11 w-full min-w-0 border border-ink/30 bg-pure px-3 text-sm"
      />
      <button type="submit" className="btn">OK</button>
    </form>
  )
}
