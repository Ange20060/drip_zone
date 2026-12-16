import { apiRequest } from './api'

interface PaginatedResponse<T> {
  data: T[]
  meta: { total: number; current_page: number; last_page: number; per_page: number }
}

export interface AdminVariant {
  id: number
  product_id: number
  sku: string
  size: string | null
  color: string | null
  price_xof: number
  cost_xof: number | null
  is_preorderable: boolean
  preorder_lead_days: number | null
  is_active: boolean
  inventory?: { id: number; quantity_on_hand: number; quantity_reserved: number; low_stock_threshold: number }[]
}

export interface AdminProduct {
  id: number
  name: string
  slug: string
  description: string | null
  brand_id: number | null
  category_id: number
  is_active: boolean
  is_featured: boolean
  published_at: string | null
  deleted_at?: string | null
  brand?: { id: number; name: string; slug: string }
  category?: { id: number; name: string; slug: string }
  variants: AdminVariant[]
  images?: { id: number; alt: string | null; media?: AdminMedia }[]
}

export interface AdminBrand {
  id: number
  name: string
  slug: string
  is_own: boolean
  products_count?: number
}

export interface AdminCategory {
  id: number
  parent_id: number | null
  name: string
  slug: string
  position: number
  products_count?: number
  children?: AdminCategory[]
}

export interface AdminMedia {
  id: number
  original_name: string
  folder: string | null
  alt: string | null
  width: number
  height: number
  size_bytes: number
  urls: { thumb: string; md: string; lg: string }
  created_at: string
}

export interface AdminSupplier {
  id: number
  name: string
  contact_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  country: string | null
  notes: string | null
  is_active: boolean
  purchase_orders_count?: number
}

export interface SupplierTariff {
  id: number
  variant_id: number
  supplier_sku: string | null
  unit_cost_xof: number
  lead_days: number | null
  variant: AdminVariant & { product: { id: number; name: string } }
}

export interface PurchaseOrderLine {
  id: number
  variant_id: number
  sku: string
  product: string
  size: string | null
  color: string | null
  quantity: number
  received_quantity: number
  remaining_quantity: number
  unit_cost_xof: number
}

export interface PurchaseOrder {
  id: number
  reference: string
  status: 'draft' | 'ordered' | 'partially_received' | 'received' | 'closed' | 'canceled'
  supplier: { id: number; name: string }
  expected_at: string | null
  ordered_at: string | null
  note: string | null
  total_xof: number
  paid_xof: number
  balance_xof: number
  items: PurchaseOrderLine[]
  payments: { id: number; amount_xof: number; paid_at: string; method: string | null; reference: string | null }[]
  receipts: { id: number; received_at: string; note: string | null; items: { purchase_order_item_id: number; quantity: number }[] }[]
}

export type OrderStatus = 'new' | 'confirmed' | 'preparing' | 'shipped' | 'delivered' | 'canceled'

export interface AdminOrder {
  id: number
  reference: string
  source: 'storefront' | 'control'
  status: OrderStatus
  customer: { id: number; name: string; phone: string; email: string | null }
  delivery_address: string
  delivery_city: string | null
  delivery_instructions: string | null
  delivery_fee_xof: number | null
  subtotal_xof: number
  total_xof: number
  created_at: string
  delivered_at: string | null
  canceled_at: string | null
  items: {
    id: number
    variant_id: number | null
    product_name: string
    sku: string
    size: string | null
    color: string | null
    quantity: number
    unit_price_xof: number
    subtotal_xof: number
  }[]
  status_history: {
    from_status: OrderStatus | null
    to_status: OrderStatus
    note: string | null
    changed_by: string | null
    created_at: string
  }[]
}

export interface AdminCustomer {
  id: number
  name: string
  phone: string
  email: string | null
  notes: string | null
  orders_count: number
  last_order_at: string | null
  created_at: string
  orders?: AdminOrder[]
}

export interface CreateOrderInput {
  customer_name: string
  customer_phone: string
  customer_email?: string
  delivery_address: string
  delivery_city?: string
  delivery_instructions?: string
  delivery_fee_xof?: number
  promo_code?: string
  items: { variant_id: number; quantity: number }[]
}

export interface StoreOrderResult {
  reference: string
  status: OrderStatus
  subtotal_xof: number
  discount_xof: number
  promo_code: string | null
  delivery_fee_xof: number | null
  delivery_fee_pending: boolean
  total_xof: number
  items: { product_name: string; sku: string; size: string | null; color: string | null; quantity: number; unit_price_xof: number; subtotal_xof: number }[]
}

interface CollectionResponse<T> {
  data: T[]
}

interface ResourceResponse<T> {
  data: T
}

export interface ProductInput {
  name: string
  brand_id: number | null
  category_id: number
  slug?: string
  description?: string
  is_featured?: boolean
  is_active?: boolean
  published_at?: string | null
  variants?: {
    sku?: string
    size?: string | null
    color?: string | null
    price_xof: number
    cost_xof?: number | null
    is_preorderable?: boolean
    preorder_lead_days?: number | null
    is_active?: boolean
  }[]
}

interface SupplierInput {
  name: string
  contact_name?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  country?: string | null
  notes?: string | null
  is_active?: boolean
}

interface PurchaseOrderInput {
  supplier_id: number
  expected_at?: string | null
  note?: string | null
  items: { variant_id: number; quantity: number; unit_cost_xof?: number }[]
}

export interface InventoryRow extends InventoryAlert {
  variant_id: number
  warehouse_id: number
  on_hand: number
  reserved: number
  low_stock_threshold: number
}

export interface InventoryMovement {
  id: number
  type: string
  reason: string | null
  quantity: number
  note: string | null
  sku: string | null
  product: string | null
  created_at: string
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

export interface AuditEvent {
  id: number
  action: string
  actor: string
  subject_type: string | null
  subject_id: number | null
  created_at: string
}

export interface OutstandingOrder {
  id: number
  reference: string
  status: OrderStatus
  customer: { name: string; phone: string }
  subtotal_xof: number
  delivery_fee_xof: number
  total_xof: number
  paid_xof: number
  balance_xof: number
  created_at: string
}

export interface VerifiedPayment {
  id: number
  method: 'bank_transfer'
  amount_xof: number
  paid_at: string
  reference: string
  status: 'verified'
  verified_at: string
  verified_by: string
  order: { id: number; reference: string; customer: string }
}

export interface FinanceSummary {
  from: string
  to: string
  verified_customer_payments_xof: number
  supplier_payments_xof: number
  net_cash_flow_xof: number
  verified_customer_payment_count: number
  supplier_payment_count: number
  note: string
}

export interface PromoCode {
  id: number
  code: string
  type: 'fixed' | 'percentage'
  value: number
  minimum_subtotal_xof: number | null
  usage_limit: number | null
  used_count: number
  starts_at: string | null
  ends_at: string | null
  is_active: boolean
  created_at: string
}

export interface PromoCodeInput {
  code: string
  type: PromoCode['type']
  value: number
  minimum_subtotal_xof?: number | null
  usage_limit?: number | null
  starts_at?: string | null
  ends_at?: string | null
  is_active: boolean
}

interface PromoCodeQuote {
  code: string
  discount_xof: number
  subtotal_xof: number
  total_xof: number
}

export interface StoreSettings {
  id: number
  store_name: string
  tagline: string
  phone: string | null
  email: string | null
  address: string | null
}

export interface DeliveryZone {
  id: number
  name: string
  city: string | null
  fee_xof: number
  is_active: boolean
  notes: string | null
}

export const controlApi = {
  products: (token: string, query: Record<string, string | number | boolean | undefined> = {}, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminProduct>>('/control/products', { query, token, signal }),
  orders: (token: string, query: { q?: string; status?: OrderStatus | ''; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminOrder>>('/control/orders', { query, token, signal }),
  createOrder: async (token: string, data: CreateOrderInput) =>
    (await apiRequest<ResourceResponse<AdminOrder>>('/control/orders', { method: 'POST', token, body: data })).data,
  updateOrderStatus: async (token: string, id: number, status: OrderStatus, note?: string) =>
    (await apiRequest<ResourceResponse<AdminOrder>>(`/control/orders/${id}/status`, { method: 'PATCH', token, body: { status, note } })).data,
  updateOrderDeliveryFee: async (token: string, id: number, delivery_fee_xof: number) =>
    (await apiRequest<ResourceResponse<AdminOrder>>(`/control/orders/${id}/delivery-fee`, { method: 'PATCH', token, body: { delivery_fee_xof } })).data,
  customers: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminCustomer>>('/control/customers', { query, token, signal }),
  auditLogs: (token: string, query: { q?: string; action?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AuditEvent>>('/control/audit-logs', { query, token, signal }),
  archivedProducts: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminProduct>>('/control/archive/products', { query, token, signal }),
  restoreProduct: async (token: string, id: number) =>
    (await apiRequest<ResourceResponse<AdminProduct>>(`/control/archive/products/${id}/restore`, { method: 'POST', token })).data,
  inventoryAlerts: (token: string, signal?: AbortSignal) =>
    apiRequest<ControlAlerts>('/control/inventory/alerts', { token, signal }),
  outstandingPayments: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<OutstandingOrder>>('/control/payments/outstanding', { query, token, signal }),
  payments: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<VerifiedPayment>>('/control/payments', { query, token, signal }),
  recordBankTransfer: (token: string, orderId: number, data: { amount_xof: number; paid_at: string; reference: string; idempotency_key: string; statement_verified: true }) =>
    apiRequest<{ data: VerifiedPayment; replayed: boolean }>(`/control/orders/${orderId}/bank-transfers`, { method: 'POST', token, body: data }),
  financeSummary: (token: string, query: { from: string; to: string }, signal?: AbortSignal) =>
    apiRequest<FinanceSummary>('/control/finance/summary', { query, token, signal }),
  promoCodes: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<PromoCode>>('/control/promo-codes', { query, token, signal }),
  savePromoCode: async (token: string, data: PromoCodeInput, id?: number) =>
    (await apiRequest<ResourceResponse<PromoCode>>(id ? `/control/promo-codes/${id}` : '/control/promo-codes', { method: id ? 'PATCH' : 'POST', token, body: data })).data,
  deletePromoCode: (token: string, id: number) =>
    apiRequest<void>(`/control/promo-codes/${id}`, { method: 'DELETE', token }),
  storeSettings: (token: string, signal?: AbortSignal) =>
    apiRequest<{ store: StoreSettings; delivery_zones: DeliveryZone[] }>('/control/settings', { token, signal }),
  updateStoreSettings: async (token: string, data: Omit<StoreSettings, 'id'>) =>
    (await apiRequest<ResourceResponse<StoreSettings>>('/control/settings/store', { method: 'PATCH', token, body: data })).data,
  saveDeliveryZone: async (token: string, data: Omit<DeliveryZone, 'id'>, id?: number) =>
    (await apiRequest<ResourceResponse<DeliveryZone>>(id ? `/control/delivery-zones/${id}` : '/control/delivery-zones', { method: id ? 'PATCH' : 'POST', token, body: data })).data,
  deleteDeliveryZone: (token: string, id: number) =>
    apiRequest<void>(`/control/delivery-zones/${id}`, { method: 'DELETE', token }),
  updateOwnerPassword: (token: string, data: { current_password: string; password: string; password_confirmation: string }) =>
    apiRequest<{ message: string }>('/control/settings/password', { method: 'PATCH', token, body: data }),
  validateStorePromoCode: (data: { code: string; items: { variant_id: number; quantity: number }[] }) =>
    apiRequest<PromoCodeQuote>('/store/promo-codes/validate', { method: 'POST', body: data }),
  customer: async (token: string, id: number, signal?: AbortSignal) =>
    (await apiRequest<ResourceResponse<AdminCustomer>>(`/control/customers/${id}`, { token, signal })).data,
  createCustomer: async (token: string, data: Pick<AdminCustomer, 'name' | 'phone' | 'email' | 'notes'>) =>
    (await apiRequest<ResourceResponse<AdminCustomer>>('/control/customers', { method: 'POST', token, body: data })).data,
  updateCustomer: async (token: string, id: number, data: Partial<Pick<AdminCustomer, 'name' | 'phone' | 'email' | 'notes'>>) =>
    (await apiRequest<ResourceResponse<AdminCustomer>>(`/control/customers/${id}`, { method: 'PATCH', token, body: data })).data,
  createProduct: async (token: string, data: ProductInput) =>
    (await apiRequest<ResourceResponse<AdminProduct>>('/control/products', { method: 'POST', token, body: data })).data,
  updateProduct: async (token: string, id: number, data: Partial<ProductInput>) =>
    (await apiRequest<ResourceResponse<AdminProduct>>(`/control/products/${id}`, { method: 'PATCH', token, body: data })).data,
  deleteProduct: (token: string, id: number) =>
    apiRequest<void>(`/control/products/${id}`, { method: 'DELETE', token }),
  createVariant: async (token: string, productId: number, data: NonNullable<ProductInput['variants']>[number]) =>
    (await apiRequest<ResourceResponse<AdminVariant>>(`/control/products/${productId}/variants`, { method: 'POST', token, body: data })).data,
  updateVariant: async (token: string, id: number, data: Partial<NonNullable<ProductInput['variants']>[number]>) =>
    (await apiRequest<ResourceResponse<AdminVariant>>(`/control/variants/${id}`, { method: 'PATCH', token, body: data })).data,
  deleteVariant: (token: string, id: number) =>
    apiRequest<void>(`/control/variants/${id}`, { method: 'DELETE', token }),
  media: (token: string, query: { q?: string; folder?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminMedia>>('/control/media', { query, token, signal }),
  uploadMedia: async (token: string, file: File, alt: string, folder = 'catalog') => {
    const form = new FormData()
    form.set('file', file)
    form.set('folder', folder)
    form.set('alt', alt)
    return (await apiRequest<ResourceResponse<AdminMedia>>('/control/media', { method: 'POST', token, body: form })).data
  },
  updateMedia: async (token: string, id: number, data: { alt?: string | null; folder?: string | null }) =>
    (await apiRequest<ResourceResponse<AdminMedia>>(`/control/media/${id}`, { method: 'PATCH', token, body: data })).data,
  deleteMedia: (token: string, id: number) =>
    apiRequest<void>(`/control/media/${id}`, { method: 'DELETE', token }),
  attachProductImage: (token: string, productId: number, data: { media_id: number; alt?: string }) =>
    apiRequest(`/control/products/${productId}/images`, { method: 'POST', token, body: data }),
  detachProductImage: (token: string, imageId: number) =>
    apiRequest<void>(`/control/product-images/${imageId}`, { method: 'DELETE', token }),
  brands: (token: string, signal?: AbortSignal) =>
    apiRequest<CollectionResponse<AdminBrand>>('/control/brands', { token, signal }),
  saveBrand: (token: string, data: { name: string; slug?: string; is_own: boolean }, id?: number) =>
    apiRequest<AdminBrand>(id ? `/control/brands/${id}` : '/control/brands', { method: id ? 'PATCH' : 'POST', token, body: data }),
  deleteBrand: (token: string, id: number) =>
    apiRequest<void>(`/control/brands/${id}`, { method: 'DELETE', token }),
  categories: (token: string, signal?: AbortSignal) =>
    apiRequest<CollectionResponse<AdminCategory>>('/control/categories', { token, signal }),
  saveCategory: (token: string, data: { name: string; slug?: string; parent_id?: number | null; position?: number }, id?: number) =>
    apiRequest<AdminCategory>(id ? `/control/categories/${id}` : '/control/categories', { method: id ? 'PATCH' : 'POST', token, body: data }),
  deleteCategory: (token: string, id: number) =>
    apiRequest<void>(`/control/categories/${id}`, { method: 'DELETE', token }),
  inventory: (token: string, query: { q?: string; status?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<InventoryRow>>('/control/inventory', { query, token, signal }),
  inventoryMovements: (token: string, page = 1, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<InventoryMovement>>('/control/inventory/movements', { query: { page }, token, signal }),
  adjustInventory: (token: string, data: { variant_id: number; quantity: number; reason: string; note?: string; idempotency_key: string }) =>
    apiRequest<{ movement_id: number; on_hand: number; reserved: number; available: number; replayed: boolean }>('/control/inventory/adjustments', { method: 'POST', token, body: data }),
  updateInventoryThreshold: (token: string, id: number, low_stock_threshold: number) =>
    apiRequest<{ id: number; low_stock_threshold: number }>(`/control/inventory/${id}/threshold`, { method: 'PATCH', token, body: { low_stock_threshold } }),
  suppliers: (token: string, query: { q?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<AdminSupplier>>('/control/suppliers', { query, token, signal }),
  supplier: (token: string, id: number, signal?: AbortSignal) =>
    apiRequest<AdminSupplier & { products: SupplierTariff[] }>(`/control/suppliers/${id}`, { token, signal }),
  upsertSupplierProduct: (token: string, supplierId: number, data: { variant_id: number; supplier_sku?: string; unit_cost_xof: number; lead_days?: number }) =>
    apiRequest(`/control/suppliers/${supplierId}/products`, { method: 'POST', token, body: data }),
  deleteSupplierProduct: (token: string, supplierId: number, supplierProductId: number) =>
    apiRequest<void>(`/control/suppliers/${supplierId}/products/${supplierProductId}`, { method: 'DELETE', token }),
  saveSupplier: (token: string, data: SupplierInput, id?: number) =>
    apiRequest<AdminSupplier>(id ? `/control/suppliers/${id}` : '/control/suppliers', { method: id ? 'PATCH' : 'POST', token, body: data }),
  deleteSupplier: (token: string, id: number) =>
    apiRequest<void>(`/control/suppliers/${id}`, { method: 'DELETE', token }),
  purchaseOrders: (token: string, query: { status?: string; page?: number }, signal?: AbortSignal) =>
    apiRequest<PaginatedResponse<PurchaseOrder>>('/control/purchase-orders', { query, token, signal }),
  savePurchaseOrder: async (token: string, data: PurchaseOrderInput) =>
    (await apiRequest<ResourceResponse<PurchaseOrder>>('/control/purchase-orders', { method: 'POST', token, body: data })).data,
  updatePurchaseOrder: async (token: string, id: number, data: Omit<PurchaseOrderInput, 'supplier_id'>) =>
    (await apiRequest<ResourceResponse<PurchaseOrder>>(`/control/purchase-orders/${id}`, { method: 'PATCH', token, body: data })).data,
  purchaseOrderAction: async (token: string, id: number, action: 'place' | 'cancel' | 'close') =>
    (await apiRequest<ResourceResponse<PurchaseOrder>>(`/control/purchase-orders/${id}/${action}`, { method: 'POST', token })).data,
  receivePurchaseOrder: (token: string, id: number, data: { idempotency_key: string; note?: string; lines: { purchase_order_item_id: number; quantity: number }[] }) =>
    apiRequest<{ replayed: boolean; receipt_id: number; purchase_order: PurchaseOrder }>(`/control/purchase-orders/${id}/receipts`, { method: 'POST', token, body: data }),
  addPurchaseOrderPayment: async (token: string, id: number, data: { amount_xof: number; paid_at: string; method?: string; reference?: string }) =>
    (await apiRequest<ResourceResponse<PurchaseOrder>>(`/control/purchase-orders/${id}/payments`, { method: 'POST', token, body: data })).data,
  placeStoreOrder: async (data: CreateOrderInput & { idempotency_key: string }) =>
    (await apiRequest<ResourceResponse<StoreOrderResult>>('/store/orders', { method: 'POST', body: data })).data,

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
