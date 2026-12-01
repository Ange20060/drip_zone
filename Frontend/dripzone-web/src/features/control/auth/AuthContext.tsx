import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError } from '../../../services/api'
import { authApi, authStorage, type AdminUser } from '../../../services/auth'
import { AuthContext } from './auth-context'

type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'error'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() => authStorage.getToken() ? 'checking' : 'anonymous')
  const [user, setUser] = useState<AdminUser | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [checkVersion, setCheckVersion] = useState(0)

  useEffect(() => {
    const savedToken = authStorage.getToken()
    if (!savedToken) {
      return
    }

    const controller = new AbortController()
    authApi.me(savedToken, controller.signal).then((profile) => {
      if (profile.role !== 'owner') {
        authStorage.clearToken()
        setToken(null)
        setUser(null)
        setStatus('anonymous')
        return
      }
      setToken(savedToken)
      setUser(profile)
      setError(null)
      setStatus('authenticated')
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiError && (cause.status === 401 || cause.status === 403)) {
        authStorage.clearToken()
        setToken(null)
        setUser(null)
        setStatus('anonymous')
        return
      }
      setError(cause instanceof Error ? cause : new Error('Impossible de vérifier la session.'))
      setStatus('error')
    })

    return () => controller.abort()
  }, [checkVersion])

  const login = useCallback(async (email: string, password: string) => {
    const result = await authApi.login(email, password)
    if (result.user.role !== 'owner') {
      await authApi.logout(result.token)
      throw new ApiError(403, 'Seul le compte propriétaire peut accéder à Control.')
    }

    authStorage.saveToken(result.token)
    setToken(result.token)
    setUser(result.user)
    setError(null)
    setStatus('authenticated')
  }, [])

  const logout = useCallback(async () => {
    if (token) await authApi.logout(token)
    authStorage.clearToken()
    setToken(null)
    setUser(null)
    setError(null)
    setStatus('anonymous')
  }, [token])

  const retrySession = useCallback(() => {
    setError(null)
    setStatus('checking')
    setCheckVersion((version) => version + 1)
  }, [])

  const value = useMemo(
    () => ({ status, user, token, error, login, logout, retrySession }),
    [status, user, token, error, login, logout, retrySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
