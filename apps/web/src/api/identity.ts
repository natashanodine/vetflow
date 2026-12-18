import type { ClinicRole, TeamMember, TeamMemberInput, Vet } from '../types/clinic'
import { jsonRequest, request } from './http'

const identityApiBase = '/api/identity'

export interface CurrentUser {
  id: string
  name: string
  email: string
  role: ClinicRole
  isVeterinarian: boolean
}

export interface Session {
  user: CurrentUser
  clinic: { name: string }
}

function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return request<T>(`${identityApiBase}${path}`, init)
}

/** What waking the services ended with. */
export type WakeResult = 'ready' | 'timeout' | 'limited'

/** Thrown when the host blocks requests for a while because there were too many. */
export class TooManyRequestsError extends Error {
  constructor() {
    super(
      'The hosting service is pausing requests for a few minutes because there were too many. ' +
        'Wait 5–10 minutes (keep only one Equora tab open), then reload the page.',
    )
  }
}

/** Render's edge answers 429 with a Cloudflare challenge page when it blocks us. */
export const isRateLimited = (response: Response) =>
  response.status === 429 &&
  (response.headers.has('cf-mitigated') ||
    !(response.headers.get('content-type') ?? '').includes('application/json'))

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Wakes the backend services if they have gone to sleep (free hosting plans
 * do this after a quiet period). Resolves after one quick check when they
 * are already up. Kept gentle on purpose: too many requests make the host
 * block the site for a while.
 */
export async function wakeServices(): Promise<WakeResult> {
  const first = await checkWake()
  if (first !== 'asleep') return first === 'ready' ? 'ready' : 'limited'

  // Free hosting can take a couple of minutes to start every service from
  // cold. Never block the login page for longer than this.
  const deadline = Date.now() + 180_000
  const stopNudging = await startNudging()
  try {
    while (Date.now() < deadline) {
      await sleep(10_000)
      const state = await checkWake()
      if (state === 'ready') return 'ready'
      if (state === 'limited') return 'limited'
    }
    return 'timeout'
  } finally {
    stopNudging()
  }
}

/** One quick check of every service, done by the site. */
async function checkWake(): Promise<'ready' | 'asleep' | 'limited'> {
  try {
    const response = await fetch('/api/wake?once', { signal: AbortSignal.timeout(25_000) })
    if (response.status === 429) return 'limited'
    const body = (await response.json().catch(() => null)) as {
      ready?: boolean
      asleep?: string[]
    } | null
    if (response.ok && body?.ready) return 'ready'
    // Locally (no wake support) the site answers 404: nothing to wake.
    if (response.status === 404) return 'ready'
    if (body?.asleep) console.warn('Services still starting:', body.asleep.join(', '))
  } catch {
    // The site itself may be unreachable for a moment; try again shortly.
  }
  return 'asleep'
}

/**
 * Sleeping services on Render's free plan start when a browser visits them
 * (requests from servers, like this site's own, aren't enough). Loads each
 * service's health page once in a hidden frame, and requests it again every
 * 30 seconds, until stopped.
 */
async function startNudging() {
  let urls: string[] = []
  try {
    const response = await fetch('/api/wake/targets')
    if (response.ok) urls = ((await response.json()) as { urls?: string[] }).urls ?? []
  } catch {
    // Without the list there's nothing to visit; the normal wake still runs.
  }
  if (urls.length === 0) return () => undefined

  const frames = urls.map((url) => {
    const frame = document.createElement('iframe')
    frame.src = url
    frame.title = 'Starting the clinic system'
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.style.cssText =
      'position:absolute;width:1px;height:1px;border:0;opacity:0;pointer-events:none'
    document.body.appendChild(frame)
    return frame
  })
  const visitAll = () => {
    for (const url of urls) {
      fetch(url, { mode: 'no-cors', cache: 'no-store' }).catch(() => undefined)
    }
  }
  const timer = setInterval(visitAll, 30_000)
  return () => {
    clearInterval(timer)
    for (const frame of frames) frame.remove()
  }
}

/** Returns null when nobody is signed in (without redirecting). */
export async function getSession(): Promise<Session | null> {
  const response = await fetch(`${identityApiBase}/auth/me`, {
    credentials: 'same-origin',
  })
  if (response.status === 401) return null
  if (isRateLimited(response)) throw new TooManyRequestsError()
  if (!response.ok) throw new Error('Unable to check your sign-in')
  return response.json() as Promise<Session>
}

/** Statuses a sleeping or still-starting backend answers with. */
const WAKING_STATUSES = new Set([502, 503, 504])

export async function login(email: string, password: string) {
  const attempt = () =>
    fetch(`${identityApiBase}/auth/login`, {
      ...jsonRequest('POST', { email, password }),
      credentials: 'same-origin',
    })

  let response = await attempt()
  // The services may have gone back to sleep since the page loaded: wake
  // them and try again instead of showing an error.
  for (let retry = 0; retry < 2 && WAKING_STATUSES.has(response.status); retry++) {
    if ((await wakeServices()) === 'limited') throw new TooManyRequestsError()
    response = await attempt()
  }
  if (isRateLimited(response)) throw new TooManyRequestsError()

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string
    } | null
    throw new Error(body?.message ?? 'Unable to sign in right now.')
  }
}

export function logout() {
  return apiRequest<{ ok: true }>('/auth/logout', { method: 'POST' })
}

export function changePassword(currentPassword: string, newPassword: string) {
  return apiRequest<{ ok: true }>(
    '/auth/change-password',
    jsonRequest('POST', { currentPassword, newPassword }),
  )
}

export function getTeam(): Promise<TeamMember[]> {
  return apiRequest<TeamMember[]>('/team')
}

export function createTeamMember(
  input: Required<Omit<TeamMemberInput, 'isActive' | 'isVeterinarian'>> & {
    isVeterinarian?: boolean
  },
): Promise<TeamMember> {
  return apiRequest<TeamMember>('/team', jsonRequest('POST', input))
}

export function updateTeamMember(userId: string, input: TeamMemberInput): Promise<TeamMember> {
  return apiRequest<TeamMember>(`/team/${userId}`, jsonRequest('PATCH', input))
}

export function deleteTeamMember(userId: string): Promise<void> {
  return apiRequest<void>(`/team/${userId}`, { method: 'DELETE' })
}

export function getVets(): Promise<Vet[]> {
  return apiRequest<Vet[]>('/vets')
}

export function updateClinicName(name: string): Promise<{ name: string }> {
  return apiRequest<{ name: string }>('/clinic', jsonRequest('PATCH', { name }))
}
