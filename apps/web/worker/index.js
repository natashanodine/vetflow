/**
 * Cloudflare Worker for the Equora website.
 *
 * Static files (the built React app) are served by Cloudflare directly. Only
 * requests to /api/* reach this code; they are forwarded to the backend
 * gateway on Render (API_ORIGIN), with the /api prefix removed, just like
 * nginx does in Docker. Because the browser only ever talks to this one
 * site, sign-in cookies work without any cross-site setup.
 */
/** How long one /api/wake call keeps trying before answering. */
const WAKE_TIMEOUT_MS = 55_000
/** With ?once: one check of each service, answered within this time. */
const ONCE_TIMEOUT_MS = 20_000
const RETRY_DELAY_MS = 5_000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Polls a service's /health until it answers with real JSON (a sleeping
 * host can answer with a holding page instead), or time runs out.
 * @param {string} baseUrl
 * @param {number} deadline
 */
async function waitUntilHealthy(baseUrl, deadline, attempts) {
  // Few attempts, each allowed to wait a long time: free Cloudflare Workers
  // may make at most 50 outgoing requests per call, and too many requests
  // make Render's edge block this site for a while (HTTP 429).
  for (let attempt = 0; attempt < attempts && Date.now() < deadline; attempt++) {
    try {
      const response = await fetch(`${baseUrl}/health`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(Math.max(1_000, Math.min(30_000, deadline - Date.now()))),
      })
      if (response.status === 429 || response.headers.get('cf-mitigated')) return 'limited'
      const body = await response.json().catch(() => null)
      if (response.ok && body && body.status === 'ok') return 'ready'
    } catch {
      // Not up yet.
    }
    if (attempt + 1 < attempts) await sleep(RETRY_DELAY_MS)
  }
  return 'asleep'
}

/**
 * Wakes every backend service directly from here. Hosts that put idle
 * services to sleep (Render's free plan) only wake them for requests from
 * outside, so the gateway can't reliably wake its neighbours itself.
 * @param {string} wakeUrls comma-separated service base URLs
 */
async function wakeAll(wakeUrls, once) {
  const urls = wakeUrls
    .split(',')
    .map((value) => value.trim().replace(/\/$/, ''))
    .filter(Boolean)
  const deadline = Date.now() + (once ? ONCE_TIMEOUT_MS : WAKE_TIMEOUT_MS)
  const results = await Promise.all(
    urls.map(async (baseUrl) => [baseUrl, await waitUntilHealthy(baseUrl, deadline, once ? 1 : 4)]),
  )
  if (results.some(([, state]) => state === 'limited')) {
    return Response.json({ ready: false, limited: true }, { status: 429 })
  }
  const asleep = results
    .filter(([, state]) => state !== 'ready')
    .map(([baseUrl]) => new URL(baseUrl).hostname.split('.')[0])
  return asleep.length === 0
    ? Response.json({ ready: true })
    : Response.json({ ready: false, asleep }, { status: 503 })
}

export default {
  /**
   * @param {Request} request
   * @param {{ API_ORIGIN?: string, WAKE_URLS?: string, ASSETS: { fetch: (request: Request) => Promise<Response> } }} env
   */
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request)
    }

    if (url.pathname === '/api/wake' && env.WAKE_URLS) {
      return wakeAll(env.WAKE_URLS, url.searchParams.has('once'))
    }

    // The services' health pages, so the browser can wake them itself:
    // Render now only starts a sleeping service for requests from a browser.
    if (url.pathname === '/api/wake/targets') {
      const urls = (env.WAKE_URLS ?? '')
        .split(',')
        .map((value) => value.trim().replace(/\/$/, ''))
        .filter(Boolean)
        .map((baseUrl) => `${baseUrl}/health`)
      return Response.json({ urls })
    }

    if (!env.API_ORIGIN) {
      return Response.json(
        { message: 'API_ORIGIN is not configured for this site.' },
        { status: 500 },
      )
    }

    const target = new URL(env.API_ORIGIN)
    target.pathname = url.pathname.slice('/api'.length) || '/'
    target.search = url.search

    const headers = new Headers(request.headers)
    headers.delete('host')
    headers.set('x-forwarded-host', url.host)
    headers.set('x-forwarded-proto', url.protocol.replace(':', ''))

    const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
    return fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    })
  },
}
