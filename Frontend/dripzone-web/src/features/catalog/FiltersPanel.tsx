import { parseNonNegInt, type CatalogFilters } from '../../hooks/useCatalogFilters'
import type { Brand, Category, Facets } from '../../types/api'

interface Props {
  filters: CatalogFilters
  update: (patch: Partial<CatalogFilters>) => void
  categories: Category[]
  brands: Brand[]
  facets?: Facets
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-ink/10 py-5">
      <legend className="float-left mb-3 w-full font-impact text-sm font-bold uppercase tracking-[0.14em]">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  )
}

export function FiltersPanel({ filters, update, categories, brands, facets }: Props) {
  return (
    <div>
      <Section title="Catégorie">
        <ul className="space-y-1.5 text-sm">
          <li>
            <label className="flex cursor-pointer items-center gap-2 py-1">
              <input type="radio" name="category" checked={filters.category === ''} onChange={() => update({ category: '' })} />
              Toutes
            </label>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-2 py-1">
                <input type="radio" name="category" checked={filters.category === c.slug} onChange={() => update({ category: c.slug })} />
                {c.name}
              </label>
              {c.children.length > 0 && (
                <ul className="ml-6">
                  {c.children.map((ch) => (
                    <li key={ch.id}>
                      <label className="flex cursor-pointer items-center gap-2 py-1">
                        <input type="radio" name="category" checked={filters.category === ch.slug} onChange={() => update({ category: ch.slug })} />
                        {ch.name}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Section>

      {brands.length > 0 && (
        <Section title="Marque">
          <ul className="space-y-1.5 text-sm">
            {brands.map((b) => (
              <li key={b.slug}>
                <label className="flex cursor-pointer items-center gap-2 py-1">
                  <input type="checkbox" checked={filters.brand.includes(b.slug)} onChange={() => update({ brand: toggle(filters.brand, b.slug) })} />
                  {b.name}
                </label>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Disponibilité">
        <ul className="space-y-1.5 text-sm">
          {([['', 'Toutes'], ['in_stock', 'En stock'], ['pre_order', 'Sur commande']] as const).map(([value, label]) => (
            <li key={value}>
              <label className="flex cursor-pointer items-center gap-2 py-1">
                <input type="radio" name="availability" checked={filters.availability === value} onChange={() => update({ availability: value })} />
                {label}
              </label>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Prix (XOF)">
        <form
          key={`${filters.priceMin ?? ''}-${filters.priceMax ?? ''}`}
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const fd = new FormData(e.currentTarget)
            update({ priceMin: parseNonNegInt(fd.get('min')), priceMax: parseNonNegInt(fd.get('max')) })
          }}
        >
          <input name="min" type="number" inputMode="numeric" min={0} step={500} aria-label="Prix minimum"
            defaultValue={filters.priceMin ?? ''} placeholder={String(facets?.price.min ?? 'Min')}
            className="min-h-10 w-full min-w-0 border border-ink/30 bg-pure px-2 text-sm" />
          <span aria-hidden="true">–</span>
          <input name="max" type="number" inputMode="numeric" min={0} step={500} aria-label="Prix maximum"
            defaultValue={filters.priceMax ?? ''} placeholder={String(facets?.price.max ?? 'Max')}
            className="min-h-10 w-full min-w-0 border border-ink/30 bg-pure px-2 text-sm" />
          <button type="submit" className="btn-outline !px-3">OK</button>
        </form>
      </Section>

      {facets && facets.sizes.length > 0 && (
        <Section title="Taille">
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={filters.size.includes(s)}
                onClick={() => update({ size: toggle(filters.size, s) })}>{s}</button>
            ))}
          </div>
        </Section>
      )}

      {facets && facets.colors.length > 0 && (
        <Section title="Couleur">
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={filters.color.includes(c)}
                onClick={() => update({ color: toggle(filters.color, c) })}>{c}</button>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
