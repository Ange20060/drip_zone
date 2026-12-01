import { useState, type FormEvent } from 'react'
import { Navigate, Link, useLocation } from 'react-router-dom'
import { ApiError } from '../../services/api'
import { useAuth } from './auth/auth-context'

export function LoginPage() {
  const { status, error: sessionError, retrySession, login } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const requestedPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname
  const destination = requestedPath?.startsWith('/control') ? requestedPath : '/control'

  if (status === 'authenticated') return <Navigate to={destination} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email.trim(), password)
    } catch (cause) {
      if (cause instanceof ApiError && cause.errors) {
        setError(Object.values(cause.errors).flat()[0] ?? cause.message)
      } else if (cause instanceof ApiError && cause.status === 429) {
        setError('Trop de tentatives. Patiente un instant avant de réessayer.')
      } else {
        setError(cause instanceof Error ? cause.message : 'La connexion a échoué.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (status === 'checking') {
    return <div className="control-auth-state" role="status">Vérification de la session…</div>
  }

  if (status === 'error') {
    return (
      <div className="control-auth-state">
        <h1>Connexion indisponible</h1>
        <p>{sessionError?.message ?? 'La session n’a pas pu être vérifiée.'}</p>
        <button className="control-button" type="button" onClick={retrySession}>Réessayer</button>
      </div>
    )
  }

  return (
    <main className="control-login">
      <div className="control-login-art" aria-hidden="true">
        <span className="control-login-edition">Avenue229 · Control</span>
        <img src="/brand-mascot.png" alt="" width={386} height={379} />
        <p>Fais parler<br /><em>ton drip.</em></p>
        <span className="control-login-number">DZ / 01</span>
      </div>

      <section className="control-login-panel" aria-labelledby="control-login-title">
        <Link to="/" className="control-login-wordmark" aria-label="Retour à Drip Zone">
          <img src="/brand-wordmark.png" alt="Drip Zone" width={577} height={119} />
        </Link>
        <p className="control-eyebrow">Espace propriétaire / Avenue229</p>
        <h1 id="control-login-title">Ravi de te revoir.</h1>
        <p className="control-login-description">Connecte-toi pour piloter ton univers Drip Zone.</p>

        <form className="control-login-form" onSubmit={submit}>
          <label htmlFor="control-email">Adresse e-mail</label>
          <input
            id="control-email"
            autoComplete="username"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="control-password">Mot de passe</label>
          <input
            id="control-password"
            autoComplete="current-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && <p className="control-form-error" role="alert">{error}</p>}
          <button className="control-button control-login-submit" type="submit" disabled={submitting}>
            {submitting ? 'Connexion…' : 'Ouvrir Control'} <span aria-hidden="true">↗</span>
          </button>
        </form>

        <p className="control-login-footnote">Accès privé réservé au propriétaire.</p>
        <span className="sr-only">Après connexion, tu seras dirigé vers {destination}.</span>
      </section>
    </main>
  )
}
