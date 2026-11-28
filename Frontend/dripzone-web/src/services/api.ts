const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1'

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

export type Query = Record<string, string | number | boolean | string[] | undefined | null>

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

export async function apiGet<T>(path: string, query: Query = {}, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}${path}${buildQuery(query)}`, {
    headers: { Accept: 'application/json' },
    signal,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.message ?? 'Erreur réseau', body.errors)
  }
  return res.json() as Promise<T>
}
