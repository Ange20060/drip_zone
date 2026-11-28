import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Query } from '../services/api'

export type Sort = 'newest' | 'price_asc' | 'price_desc' | 'name'
export type AvailabilityFilter = '' | 'in_stock' | 'pre_order'

export interface CatalogFilters {
  q: string
  category: string
  brand: string[]
  size: string[]
  color: string[]
  priceMin?: number
  priceMax?: number
  availability: AvailabilityFilter
  sort: Sort
  page: number
}

const SORTS: Sort[] = ['newest', 'price_asc', 'price_desc', 'name']

const URL_KEYS: Record<keyof CatalogFilters, string> = {
  q: 'q', category: 'category', brand: 'brand', size: 'size', color: 'color',
  priceMin: 'price_min', priceMax: 'price_max', availability: 'availability', sort: 'sort', page: 'page',
}

export function parseNonNegInt(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 ? n : undefined
}

export function toApiFilters(f: CatalogFilters, perPage = 12): Query {
  return {
    q: f.q, category: f.category, brand: f.brand, size: f.size, color: f.color,
    price_min: f.priceMin, price_max: f.priceMax, availability: f.availability,
    sort: f.sort, page: f.page, per_page: perPage,
  }
}

export function useCatalogFilters() {
  const [params, setParams] = useSearchParams()

  const filters = useMemo<CatalogFilters>(() => {
    const sort = params.get('sort') as Sort
    const availability = params.get('availability')
    return {
      q: params.get('q')?.trim() ?? '',
      category: params.get('category') ?? '',
      brand: params.getAll('brand'),
      size: params.getAll('size'),
      color: params.getAll('color'),
      priceMin: parseNonNegInt(params.get('price_min')),
      priceMax: parseNonNegInt(params.get('price_max')),
      availability: availability === 'in_stock' || availability === 'pre_order' ? availability : '',
      sort: SORTS.includes(sort) ? sort : 'newest',
      page: Math.max(1, parseNonNegInt(params.get('page')) ?? 1),
    }
  }, [params])

  const update = useCallback(
    (patch: Partial<CatalogFilters>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(patch)) {
            const name = URL_KEYS[key as keyof CatalogFilters]
            next.delete(name)
            const values = Array.isArray(value)
              ? value
              : value === undefined || value === '' ? [] : [String(value)]
            values.forEach((v) => next.append(name, v))
          }
          if (!('page' in patch)) next.delete('page') // tout changement de filtre revient à la page 1
          return next
        },
        { replace: 'q' in patch },
      )
    },
    [setParams],
  )

  const reset = useCallback(() => setParams(new URLSearchParams()), [setParams])

  const activeCount =
    filters.brand.length + filters.size.length + filters.color.length +
    (filters.availability ? 1 : 0) + (filters.category ? 1 : 0) +
    (filters.priceMin !== undefined || filters.priceMax !== undefined ? 1 : 0)

  return { filters, update, reset, activeCount }
}
