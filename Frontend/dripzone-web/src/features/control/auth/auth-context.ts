import { createContext, useContext } from 'react'
import type { AdminUser } from '../../../services/auth'

type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  user: AdminUser | null
  token: string | null
  error: Error | null
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  retrySession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider.')
  return context
}
