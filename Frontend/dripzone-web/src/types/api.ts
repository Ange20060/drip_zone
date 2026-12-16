export type VariantAvailability = 'in_stock' | 'available' | 'pre_order' | 'unavailable'
export type Availability = VariantAvailability | 'hybrid'

export interface Variant {
  id: number
  sku: string
  size: string | null
  color: string | null
  price_xof: number
  availability: VariantAvailability
  lead_days?: number | null
}

export interface ProductImage {
  variant_id: number | null
  alt: string
  width: number | null
  height: number | null
  urls: { thumb?: string; md?: string; lg?: string } | null
}

export interface Product {
  id: number
  slug: string
  name: string
  brand: { name: string; slug: string } | null
  category: { name: string; slug: string } | null
  is_featured: boolean
  price_from: number | null
  availability: Availability
  images: ProductImage[]
  variants: Variant[]
  description?: string | null
}

export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; total: number; per_page: number }
}

export interface Category {
  id: number
  name: string
  slug: string
  children: { id: number; name: string; slug: string }[]
}

export interface Brand { name: string; slug: string; is_own: boolean }

export interface Facets {
  sizes: string[]
  colors: string[]
  price: { min: number | null; max: number | null }
}
