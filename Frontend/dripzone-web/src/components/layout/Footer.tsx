import { Link } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { PRIMARY_NAV, SECONDARY_NAV } from '../../app/nav'

export function Footer() {
  return (
    <footer className="footer border-t border-ink/10">
      <div className="footer-inner mx-auto grid gap-10 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <div className="footer-brand">
            <Logo className="footer-wordmark" />
            <img className="footer-mascot" src="/brand-mascot.png" alt="" aria-hidden="true" width={386} height={379} />
          </div>
          <p className="footer-tagline mt-3">Fais parler ton drip.</p>
          <p className="footer-caption mt-3">Contemporary streetwear culture · Avenue229</p>
        </div>
        <nav aria-label="Boutique">
          <ul className="footer-links space-y-2 text-sm">
            {PRIMARY_NAV.map((i) => <li key={i.label}><Link to={i.to}>{i.label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Informations">
          <ul className="footer-links space-y-2 text-sm">
            {SECONDARY_NAV.map((i) => <li key={i.label}><Link to={i.to}>{i.label}</Link></li>)}
            <li><Link to="/track">Suivi de commande</Link></li>
          </ul>
        </nav>
      </div>
      <p className="border-t border-paper/10 px-4 py-5 text-center text-xs text-paper/50">
        © {new Date().getFullYear()} Drip Zone
      </p>
    </footer>
  )
}
