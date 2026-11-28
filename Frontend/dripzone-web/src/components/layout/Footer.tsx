import { Link } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { PRIMARY_NAV, SECONDARY_NAV } from '../../app/nav'

export function Footer() {
  return (
    <footer className="mt-24 border-t border-ink/10 bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 lg:grid-cols-[2fr_1fr_1fr] lg:px-8">
        <div>
          <Logo />
          <p className="mt-4 font-display text-2xl">Fais parler ton drip.</p>
          <p className="mt-2 text-sm text-paper/70">Contemporary streetwear culture · Avenue229</p>
        </div>
        <nav aria-label="Boutique">
          <ul className="space-y-2 text-sm">
            {PRIMARY_NAV.map((i) => <li key={i.label}><Link to={i.to} className="hover:underline">{i.label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Informations">
          <ul className="space-y-2 text-sm">
            {SECONDARY_NAV.map((i) => <li key={i.label}><Link to={i.to} className="hover:underline">{i.label}</Link></li>)}
            <li><Link to="/track" className="hover:underline">Suivi de commande</Link></li>
          </ul>
        </nav>
      </div>
      <p className="border-t border-paper/10 px-4 py-5 text-center text-xs text-paper/60">
        © {new Date().getFullYear()} Drip Zone
      </p>
    </footer>
  )
}
