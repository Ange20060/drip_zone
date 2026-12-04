import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../../components/brand/logo'
import { ApiError } from '../../services/api'
import { controlApi } from '../../services/control'
import { useAuth } from './auth/auth-context'

const navigation = [
  { label: 'Overview', path: '/control', icon: 'OV', group: 'PILOTAGE' },
  { label: 'Commandes', path: '/control/orders', icon: 'CO', group: 'VENTES', apiReady: true },
  { label: 'Produits', path: '/control/products', icon: 'PR', group: 'VENTES', apiReady: true },
  { label: 'Catégories', path: '/control/categories', icon: 'CA', group: 'VENTES', apiReady: true },
  { label: 'Marques', path: '/control/brands', icon: 'MA', group: 'VENTES', apiReady: true },
  { label: 'Inventaire', path: '/control/inventory', icon: 'IN', group: 'OPÉRATIONS', apiReady: true },
  { label: 'Fournisseurs', path: '/control/suppliers', icon: 'FO', group: 'OPÉRATIONS', apiReady: true },
  { label: 'Approvisionnement', path: '/control/procurement', icon: 'AP', group: 'OPÉRATIONS', apiReady: true },
  { label: 'Clients', path: '/control/clients', icon: 'CL', group: 'FINANCE & CRM', apiReady: true },
  { label: 'Paiements', path: '/control/payments', icon: 'PA', group: 'FINANCE & CRM', apiReady: true },
  { label: 'Livraisons', path: '/control/deliveries', icon: 'LI', group: 'FINANCE & CRM', apiReady: true },
  { label: 'Finances', path: '/control/finance', icon: 'FI', group: 'FINANCE & CRM', apiReady: true },
  { label: 'Marketing', path: '/control/marketing', icon: 'MK', group: 'ÉDITORIAL', apiReady: true },
  { label: 'Creative Studio', path: '/control/studio', icon: 'CS', group: 'ÉDITORIAL', apiReady: true },
  { label: 'Archive', path: '/control/archive', icon: 'AR', group: 'ÉDITORIAL', apiReady: true },
  { label: 'Notifications', path: '/control/notifications', icon: 'NO', group: 'SYSTÈME', apiReady: true },
  { label: 'Paramètres', path: '/control/settings', icon: 'PA', group: 'SYSTÈME', apiReady: true },
  { label: 'Journal d’activité', path: '/control/audit', icon: 'JA', group: 'SYSTÈME', apiReady: true },
]

export function ControlLayout() {
  const { user, token, logout, retrySession } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const connection = useQuery({
    queryKey: ['control', 'connection'],
    queryFn: ({ signal }) => controlApi.ping(token!, signal),
    enabled: Boolean(token),
    refetchInterval: 60_000,
    retry: false,
  })

  useEffect(() => {
    if (connection.error instanceof ApiError && (connection.error.status === 401 || connection.error.status === 403)) {
      retrySession()
    }
  }, [connection.error, retrySession])

  const currentPage = navigation.find((item) =>
    item.path === '/control' ? location.pathname === item.path : location.pathname.startsWith(item.path),
  )

  async function handleLogout() {
    setLogoutError('')
    try {
      await logout()
      navigate('/control/login', { replace: true })
    } catch (cause) {
      setLogoutError(cause instanceof Error ? cause.message : 'La déconnexion a échoué.')
    }
  }

  return (
    <div className={`control-shell${collapsed ? ' is-collapsed' : ''}`}>
      {mobileOpen && (
        <button
          type="button"
          className="control-mobile-backdrop"
          aria-label="Fermer la navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`control-sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="Navigation Control">
        <div className="control-sidebar-brand">
          <Link to="/" className="control-brand-link" aria-label="Drip Zone storefront">
            <Logo className="control-wordmark" />
          </Link>
          <span className="control-brand-tag">CONTROL</span>
          <button
            type="button"
            className="control-sidebar-toggle"
            aria-label={collapsed ? 'Agrandir la navigation' : 'Réduire la navigation'}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? '›' : '‹'}
          </button>
        </div>

        <nav className="control-navigation">
          {Array.from(new Set(navigation.map((item) => item.group))).map((group) => (
            <div className="control-nav-group" key={group}>
              <p className="control-nav-heading">{group}</p>
              {navigation.filter((item) => item.group === group).map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/control'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) => `control-nav-link${isActive ? ' is-active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="control-nav-icon" aria-hidden="true">{item.icon}</span>
                  <span className="control-nav-label">{item.label}</span>
                  {item.apiReady && <span className="control-nav-status" aria-label="API disponible" />}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="control-sidebar-footer">
          <img src="/brand-mascot.png" alt="" aria-hidden="true" width={386} height={379} />
          <span><strong>AVENUE229</strong><small>Fais parler ton drip</small></span>
        </div>
      </aside>

      <div className="control-content">
        <header className="control-topbar">
          <div className="control-topbar-leading">
            <button
              type="button"
              className="control-menu-button"
              aria-label="Ouvrir la navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <span /><span /><span />
            </button>
            <div>
              <p className="control-breadcrumb">DRIP ZONE <span>/</span> CONTROL</p>
              <h1 className="control-page-title">{currentPage?.label ?? 'Control'}</h1>
            </div>
          </div>

          <div className="control-topbar-actions">
            <span className={`control-connection${connection.isError ? ' is-error' : ''}`}>
              <span />
              {connection.isPending ? 'CONNEXION…' : connection.isError ? 'API INDISPONIBLE' : 'SYSTÈME CONNECTÉ'}
            </span>
            <span className="control-private-badge"><span /> ESPACE PRIVÉ</span>
            <div className="control-profile">
              <span className="control-avatar" aria-hidden="true">{user?.name.slice(0, 1).toUpperCase() ?? 'D'}</span>
              <span className="control-profile-copy"><strong>{user?.name ?? 'Propriétaire'}</strong><small>OWNER</small></span>
              <button type="button" className="control-logout" onClick={handleLogout}>Déconnexion</button>
            </div>
          </div>
        </header>

        {logoutError && <p className="control-toast-error" role="alert">{logoutError}</p>}
        <main className="control-main"><Outlet /></main>
        <footer className="control-footer">
          <span>DRIP ZONE CONTROL</span><span>AVENUE229 · ESPACE PROPRIÉTAIRE</span>
        </footer>
      </div>
    </div>
  )
}
