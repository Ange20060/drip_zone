import { Link } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { PRIMARY_NAV, SECONDARY_NAV } from '../../app/nav'
import { InstallAppButton } from './InstallAppButton'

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
            <li><Link to="/control">Espace propriétaire</Link></li>
            <InstallAppButton />
          </ul>
        </nav>
      </div>
      <div className="footer-socials" aria-label="Réseaux sociaux et contact">
        <a href="https://wa.me/22994796425" target="_blank" rel="noopener noreferrer">WhatsApp <span>+229 94 79 64 25</span><i aria-hidden="true">↗</i></a>
        <a href="https://www.instagram.com/dripcvlture_official?dmpr=MW1xaHM2NXRqeTY0cw%3D%3D&utm_source=qr" target="_blank" rel="noopener noreferrer">Instagram <span>@dripcvlture_official</span><i aria-hidden="true">↗</i></a>
        <a href="https://www.tiktok.com/@dripzoneofficiel8?_r=1&_t=ZS-9Bv76rhpyRK" target="_blank" rel="noopener noreferrer">TikTok <span>@dripzoneofficiel8</span><i aria-hidden="true">↗</i></a>
      </div>
      <p className="border-t border-paper/10 px-4 py-5 text-center text-xs text-paper/50">
        © {new Date().getFullYear()} Drip Zone
      </p>
    </footer>
  )
}
