// identity.ts also imports this file; that's fine because both are only used
// inside functions, after every module has loaded.
import { wakeServices } from './identity'

/**
 * Shared fetch helper for the gateway API (served under /api by nginx and the
 * Vite dev proxy). A 401 means the session ended (signed out elsewhere,
 * password changed, account deactivated), so the user is sent to login.
 */
export class ApiError extends Error {
  readonly status: number
  /** Machine-readable reason from the server, e.g. "CLOSED_DAY" or "PAST". */
  readonly code: string | undefined

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function redirectToLogin(reason?: string) {
  const onLoginPage = window.location.pathname === '/login'
  if (!onLoginPage) {
    const query = reason ? `?reason=${encodeURIComponent(reason)}` : ''
    window.location.assign(`/login${query}`)
  }
}

/**
 * 502–504 mean a service was asleep (free hosting stops them after a quiet
 * spell), so the request never reached it and is safe to send again.
 */
const ASLEEP_STATUSES = new Set([502, 503, 504])

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response = await fetch(url, { credentials: 'same-origin', ...init })

  // Wake the services and try once more, instead of failing a save.
  if (ASLEEP_STATUSES.has(response.status) && !url.includes('/wake')) {
    if ((await wakeServices()) === 'ready') {
      response = await fetch(url, { credentials: 'same-origin', ...init })
    }
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string
      reason?: string
      code?: string
    } | null

    if (response.status === 401 && body?.reason) {
      redirectToLogin(body.reason)
    }

    throw new ApiError(
      body?.message ?? `Request failed with status ${response.status}`,
      response.status,
      body?.code,
    )
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function jsonRequest(
  method: 'POST' | 'PATCH' | 'PUT',
  body: unknown,
): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}
