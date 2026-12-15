const BASE = import.meta.env.VITE_API_URL ?? 'https://drip-zone-api.onrender.com/api/v1'

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(errors ? Object.values(errors).flat().join(' ') || message : message)
    this.status = status
    this.errors = errors
  }
}

export type Query = Record<string, string | number | boolean | string[] | undefined | null>

interface ApiErrorBody {
  message?: string
  errors?: Record<string, string[]>
}

interface ApiRequestOptions {
  method?: string
  query?: Query
  token?: string
  body?: unknown
  signal?: AbortSignal
}

export function buildQuery(query: Query): string {
  const p = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) value.forEach((v) => p.append(`${key}[]`, v))
    else if (typeof value === 'boolean') p.set(key, value ? '1' : '0') // Laravel refuse "true"
    else p.set(key, String(value))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`

  const response = await fetch(`${BASE}${path}${buildQuery(options.query ?? {})}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : isFormData ? options.body as FormData : JSON.stringify(options.body),
    signal: options.signal,
  })

  const responseText = await response.text()
  let payload: unknown
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      if (response.ok) {
        throw new ApiError(response.status, 'Réponse API invalide.')
      }
    }
  }

  if (!response.ok) {
    const body = payload && typeof payload === 'object' ? payload as ApiErrorBody : undefined
    throw new ApiError(response.status, body?.message ?? response.statusText ?? 'Erreur réseau', body?.errors)
  }

  if (response.status === 204) return undefined as T
  return payload as T
}

export async function apiGet<T>(path: string, query: Query = {}, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { query, signal })
}
