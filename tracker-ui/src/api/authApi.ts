import {
  apiRequest,
  setToken,
  type ApiUser,
  type LoginResponse,
} from './request'

export async function login(
  username: string,
  password: string,
): Promise<ApiUser> {
  const response = await apiRequest<LoginResponse>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    },
    false,
  )

  setToken(response.access_token)

  return getCurrentUser()
}

export function getCurrentUser(): Promise<ApiUser> {
  return apiRequest<ApiUser>('/auth/me')
}

export function logout(): void {
  sessionStorage.removeItem('tracker_access_token')
}