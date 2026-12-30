import { withTimeout } from './timeout'
import { ApiError } from './errors'

export { ApiError, withTimeout }

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '')

export interface ApiUser {
  id: number
  username: string
  role: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface RecordsResponse {
  items: unknown[]
  total: number
  limit: number
  offset: number
}

export function getApiUrl(): string {
  return API_URL
}

export function getToken(): string | null {
  return sessionStorage.getItem('tracker_access_token')
}

export function setToken(token: string): void {
  sessionStorage.setItem('tracker_access_token', token)
}

export function clearToken(): void {
  sessionStorage.removeItem('tracker_access_token')
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
): Promise<T> {
  const headers = new Headers(options.headers)

  headers.set('Accept', 'application/json')

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (authenticated) {
    const token = getToken()

    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  let response: Response

  try {
    response = await withTimeout(
      fetch(`${API_URL}${path}`, {
        ...options,
        headers,
      }),
    )
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }

    throw new ApiError('Unable to connect to the API.', 0)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const data: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      'detail' in data &&
      typeof data.detail === 'string'
        ? data.detail
        : 'The request could not be completed.'

    if (response.status === 401) {
      clearToken()
    }

    throw new ApiError(message, response.status)
  }

  return data as T
}