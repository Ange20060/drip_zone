import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

const STORAGE_KEY = 'drip-zone-wishlist-v1'

export interface WishlistEntry {
  id: number
  slug: string
}

interface WishlistValue {
  entries: WishlistEntry[]
  count: number
  has: (id: number) => boolean
  toggle: (product: WishlistEntry) => void
  remove: (id: number) => void
}

const WishlistContext = createContext<WishlistValue | null>(null)

function readWishlist(): WishlistEntry[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter((entry): entry is WishlistEntry =>
      entry && typeof entry.id === 'number' && typeof entry.slug === 'string',
    )
  } catch {
    return []
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<WishlistEntry[]>(readWishlist)

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  }, [entries])

  const value = useMemo<WishlistValue>(() => ({
    entries,
    count: entries.length,
    has: (id) => entries.some((entry) => entry.id === id),
    toggle: (product) => setEntries((current) => current.some((entry) => entry.id === product.id)
      ? current.filter((entry) => entry.id !== product.id)
      : [...current, product]),
    remove: (id) => setEntries((current) => current.filter((entry) => entry.id !== id)),
  }), [entries])

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist() {
  const context = useContext(WishlistContext)
  if (!context) throw new Error('useWishlist doit être utilisé dans WishlistProvider.')
  return context
}
