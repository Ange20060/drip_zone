import { apiRequest } from './api'

interface PaginatedResponse<T> {
  data: T[]
  meta: { total: number }
}

export interface InventoryAlert {
  id: number
  sku: string
  product: string
  size: string | null
  color: string | null
  available: number
  status: 'low' | 'out' | 'ok'
}

export interface OverduePurchaseOrder {
  id: number
  reference: string | null
  supplier: string
  status: string
  expected_at: string
  days_late: number
  remaining_units: number
}

export interface ControlAlerts {
  counts: {
    low_stock: number
    out_of_stock: number
    overdue_purchase_orders: number
  }
  low_stock: InventoryAlert[]
  out_of_stock: InventoryAlert[]
  overdue_purchase_orders: OverduePurchaseOrder[]
}

export interface ControlOverview {
  products: number
  suppliers: number
  purchaseOrdersToReceive: number
  alerts: ControlAlerts
}

export const controlApi = {
  overview: async (token: string, signal?: AbortSignal): Promise<ControlOverview> => {
    const [products, suppliers, ordered, partial, alerts] = await Promise.all([
      apiRequest<PaginatedResponse<unknown>>('/control/products', { query: { per_page: 1 }, token, signal }),
      apiRequest<PaginatedResponse<unknown>>('/control/suppliers', { query: { per_page: 1 }, token, signal }),
      apiRequest<PaginatedResponse<unknown>>('/control/purchase-orders', { query: { status: 'ordered', per_page: 1 }, token, signal }),
      apiRequest<PaginatedResponse<unknown>>('/control/purchase-orders', { query: { status: 'partially_received', per_page: 1 }, token, signal }),
      apiRequest<ControlAlerts>('/control/inventory/alerts', { token, signal }),
    ])

    return {
      products: products.meta.total,
      suppliers: suppliers.meta.total,
      purchaseOrdersToReceive: ordered.meta.total + partial.meta.total,
      alerts,
    }
  },

  ping: (token: string, signal?: AbortSignal) =>
    apiRequest<{ ok: boolean }>('/control/ping', { token, signal }),
}
