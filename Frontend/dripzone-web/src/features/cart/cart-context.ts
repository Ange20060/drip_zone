import { createContext, useContext } from 'react'

export interface CartItem {
  variantId: number
  productName: string
  productSlug: string
  sku: string
  size: string | null
  color: string | null
  unitPriceXof: number
  quantity: number
  imageUrl: string | null
  preorder: boolean
}

export interface CartContextValue {
  items: CartItem[]
  count: number
  subtotal: number
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void
  setQuantity: (variantId: number, quantity: number) => void
  removeItem: (variantId: number) => void
  clear: () => void
}

export const CartContext = createContext<CartContextValue | null>(null)

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart doit être utilisé dans CartProvider.')
  return context
}
