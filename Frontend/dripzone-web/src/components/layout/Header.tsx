import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon } from '../../components/ui/icons'
import { PRIMARY_NAV, SECONDARY_NAV } from '../../app/nav'
import { useCart } from '../../features/cart/cart-context'
import { useWishlist } from '../../features/wishlist/WishlistContext'

export function Header() {
  const [open, setOpen] = useState(false)
  const { count } = useCart()
  const wishlist = useWishlist()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <div className="site-announcement">
        <span aria-hidden="true">✳</span> Drip Zone · Avenue229 · Fais parler ton drip <span aria-hidden="true">✳</span>
      </div>
      <header className="site-header sticky top-0 z-40 border-b">
        <div className="site-header-inner mx-auto flex items-center gap-4">
          <button
            className="-ml-2 p-2 lg:hidden"
            aria-label="Ouvrir le menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
          </button>

          <Link to="/" className="mr-auto lg:mr-6" onClick={() => setOpen(false)}><Logo /></Link>

          <nav aria-label="Navigation principale" className="hidden flex-1 lg:block">
            <ul className="desktop-nav-list flex">
              {PRIMARY_NAV.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="desktop-nav-link font-impact uppercase hover:text-ink">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <Link to="/control" aria-label="Accéder à l’espace propriétaire" className="header-action hidden px-2 text-xs font-medium md:flex">
              Espace pro
            </Link>
            <Link to="/shop" aria-label="Rechercher" className="header-action"><SearchIcon /></Link>
            <Link to="/wishlist" aria-label={`Favoris${wishlist.count ? `, ${wishlist.count} article${wishlist.count > 1 ? 's' : ''}` : ''}`} className="header-action header-wishlist">
              <HeartIcon />
              {wishlist.count > 0 && <span className="header-wishlist-count">{wishlist.count > 99 ? '99+' : wishlist.count}</span>}
            </Link>
            <Link to="/track" className="header-action hidden px-2 text-xs font-medium sm:flex">Suivi</Link>
            <Link to="/cart" aria-label={`Panier${count ? `, ${count} article${count > 1 ? 's' : ''}` : ''}`} className="header-action header-cart">
              <BagIcon />
              {count > 0 && <span className="header-cart-count">{count > 99 ? '99+' : count}</span>}
            </Link>
          </div>
        </div>
      </header>

      {/* Hors du header : backdrop-filter casserait le positionnement fixed du tiroir */}
      {open && (
        <div className="mobile-drawer fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/50" aria-label="Fermer le menu" onClick={() => setOpen(false)} />
          <div id="mobile-menu" className="absolute inset-y-0 left-0 flex w-[85%] max-w-sm flex-col bg-paper p-6">
            <div className="mb-8 flex items-center justify-between">
              <Logo />
              <button className="-mr-2 p-2" aria-label="Fermer le menu" onClick={() => setOpen(false)}><CloseIcon /></button>
            </div>
            <nav aria-label="Menu mobile">
              <ul className="space-y-1 font-display text-3xl">
                {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
                  <li key={item.label}>
                    <Link to={item.to} className="block py-1.5" onClick={() => setOpen(false)}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-auto flex flex-col gap-3 border-t border-ink/10 pt-6 text-sm">
              <Link to="/cart" onClick={() => setOpen(false)}>Panier</Link>
              <Link to="/wishlist" onClick={() => setOpen(false)}>Mes favoris {wishlist.count > 0 && `(${wishlist.count})`}</Link>
              <Link to="/track" onClick={() => setOpen(false)}>Suivi de commande</Link>
              <Link to="/control" className="mobile-admin-link" onClick={() => setOpen(false)}>Espace propriétaire <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
