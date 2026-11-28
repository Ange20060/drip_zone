import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export function ComingSoon() {
  useDocumentTitle('Bientôt')
  return (
    <section className="mx-auto max-w-3xl px-4 py-24 text-center">
      <p className="font-impact text-sm uppercase tracking-[0.3em] text-dz-blue">Bientôt</p>
      <h1 className="mt-3 font-display text-4xl">Cette page arrive.</h1>
      <Link to="/shop" className="btn mt-8">Voir la boutique</Link>
    </section>
  )
}
