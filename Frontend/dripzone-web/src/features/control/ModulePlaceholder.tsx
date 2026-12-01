import { useLocation } from 'react-router-dom'

const apiModules = new Set([
  '/control/products',
  '/control/categories',
  '/control/brands',
  '/control/inventory',
  '/control/suppliers',
  '/control/procurement',
])

export function ModulePlaceholder() {
  const location = useLocation()
  const apiAvailable = apiModules.has(location.pathname)

  return (
    <section className="control-module-placeholder">
      <p className="control-eyebrow">CONSTRUCTION PROGRESSIVE / {apiAvailable ? 'API DISPONIBLE' : 'À VENIR'}</p>
      <h2>{apiAvailable ? 'La base métier est prête.' : 'Ce module arrive par étapes.'}</h2>
      <p>
        {apiAvailable
          ? 'Les endpoints sécurisés existent déjà. Son interface de gestion sera intégrée dans la prochaine étape.'
          : 'Cette rubrique sera activée lorsque ses règles métier et ses endpoints seront prêts.'}
      </p>
      <span className="control-module-stamp">DRIP ZONE <strong>CONTROL</strong></span>
    </section>
  )
}
