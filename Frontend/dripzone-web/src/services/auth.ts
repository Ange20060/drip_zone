import { apiRequest } from './api'

const TOKEN_KEY = 'drip-zone-control-token'

export interface AdminUser {
  id: number
  name: string
  email: string
  role: string
}

export interface LoginResponse {
  token: string
  user: AdminUser
}

export const authApi = {
  login: (email: string, password: string) =>
    apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  me: (token: string, signal?: AbortSignal) =>
    apiRequest<AdminUser>('/auth/me', { token, signal }),

  logout: (token: string) =>
    apiRequest<{ message: string }>('/auth/logout', { method: 'POST', token }),
}

export const authStorage = {
  getToken: () => window.sessionStorage.getItem(TOKEN_KEY),
  saveToken: (token: string) => window.sessionStorage.setItem(TOKEN_KEY, token),
  clearToken: () => window.sessionStorage.removeItem(TOKEN_KEY),
}
