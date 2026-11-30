const API_URL = import.meta.env.VITE_API_URL || '/api'
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('fmc_token')
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${API_URL}${path}`, { ...init, headers })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fieldErrors = payload.errors?.fieldErrors as Record<string, string[]> | undefined
    const details = fieldErrors
      ? Object.entries(fieldErrors)
        .map(([field, messages]) => `${field}: ${messages.join(', ')}`)
        .join('; ')
      : ''
    const message = payload.message || `Request failed (${response.status})`
    throw new Error(details && !message.includes(details) ? `${message} (${details})` : message)
  }
  return payload as T
}
