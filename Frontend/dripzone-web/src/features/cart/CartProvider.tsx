import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartItem } from './cart-context'
import { CartContext } from './cart-context'

const STORAGE_KEY = 'drip-zone-cart-v1'

function readCart(): CartItem[] {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  return raw ? JSON.parse(raw) as CartItem[] : []
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readCart)

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const value = useMemo(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.unitPriceXof * item.quantity, 0),
    addItem: (item: Omit<CartItem, 'quantity'>, quantity = 1) => setItems((current) => {
      const existing = current.find((entry) => entry.variantId === item.variantId)
      if (existing) {
        return current.map((entry) => entry.variantId === item.variantId
          ? { ...entry, quantity: Math.min(50, entry.quantity + quantity) }
          : entry)
      }
      return [...current, { ...item, quantity: Math.min(50, quantity) }]
    }),
    setQuantity: (variantId: number, quantity: number) => setItems((current) =>
      current.map((item) => item.variantId === variantId ? { ...item, quantity: Math.max(1, Math.min(50, quantity)) } : item)),
    removeItem: (variantId: number) => setItems((current) => current.filter((item) => item.variantId !== variantId)),
    clear: () => setItems([]),
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
