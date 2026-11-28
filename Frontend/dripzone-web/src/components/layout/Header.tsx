import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { BagIcon, CloseIcon, MenuIcon, SearchIcon } from '../../components/ui/icons'
import { PRIMARY_NAV, SECONDARY_NAV } from '../../app/nav'

export function Header() {
  const [open, setOpen] = useState(false)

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
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 lg:h-16 lg:px-8">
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
            <ul className="flex gap-6">
              {PRIMARY_NAV.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="font-impact text-sm uppercase tracking-[0.12em] hover:text-dz-blue">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <Link to="/shop" aria-label="Rechercher" className="p-2"><SearchIcon /></Link>
            <Link to="/track" className="hidden p-2 text-sm hover:text-dz-blue sm:block">Suivi</Link>
            <Link to="/cart" aria-label="Panier" className="p-2"><BagIcon /></Link>
          </div>
        </div>
      </header>

      {/* Hors du header : backdrop-filter casserait le positionnement fixed du tiroir */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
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
              <Link to="/track" onClick={() => setOpen(false)}>Suivi de commande</Link>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
