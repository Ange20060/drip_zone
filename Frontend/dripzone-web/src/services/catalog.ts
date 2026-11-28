import { apiGet, type Query } from './api'
import type { Brand, Category, Facets, Paginated, Product } from '../types/api'

export const catalogApi = {
  products: (query: Query, signal?: AbortSignal) =>
    apiGet<Paginated<Product>>('/store/products', query, signal),
  product: (slug: string, signal?: AbortSignal) =>
    apiGet<{ data: Product }>(`/store/products/${encodeURIComponent(slug)}`, {}, signal).then((r) => r.data),
  brands: (signal?: AbortSignal) => apiGet<{ data: Brand[] }>('/store/brands', {}, signal).then((r) => r.data),
  categories: (signal?: AbortSignal) =>
    apiGet<{ data: Category[] }>('/store/categories', {}, signal).then((r) => r.data),
  facets: (signal?: AbortSignal) => apiGet<{ data: Facets }>('/store/facets', {}, signal).then((r) => r.data),
}
