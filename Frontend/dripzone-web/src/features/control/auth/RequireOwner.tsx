import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth-context'

export function RequireOwner() {
  const { status, error, retrySession } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return <div className="control-auth-state" role="status">Vérification de la session…</div>
  }

  if (status === 'error') {
    return (
      <div className="control-auth-state">
        <h1>Connexion indisponible</h1>
        <p>{error?.message ?? 'La session n’a pas pu être vérifiée.'}</p>
        <button className="control-button" type="button" onClick={retrySession}>Réessayer</button>
      </div>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/control/login" replace state={{ from: location }} />
  }
  return <Outlet />
}
