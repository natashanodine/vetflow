import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import {
  getSession,
  logout as logoutRequest,
  TooManyRequestsError,
  wakeServices,
  type Session,
} from '../api/identity'
import { AuthContext } from './context'
import { resetWelcome } from '../lib/welcome'

/** Show the "starting up" message only when waking takes noticeably long. */
const SLOW_START_MS = 2_500

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isWaking, setIsWaking] = useState(false)
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null)
  const startedRef = useRef(false)
  const location = useLocation()

  // The public website never needs the backend, so visitors there don't wake
  // the (possibly sleeping) services. Only the login page and the app do.
  const needsSession =
    location.pathname === '/login' || location.pathname.startsWith('/app')

  const refresh = useCallback(async () => {
    try {
      setSession(await getSession())
      setBlockedMessage(null)
    } catch (error) {
      if (error instanceof TooManyRequestsError) setBlockedMessage(error.message)
      throw error
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!needsSession || startedRef.current) return
    startedRef.current = true

    const slowStart = setTimeout(() => setIsWaking(true), SLOW_START_MS)
    void (async () => {
      const woke = await wakeServices()
      clearTimeout(slowStart)
      setIsWaking(false)
      if (woke === 'limited') {
        setBlockedMessage(new TooManyRequestsError().message)
        setIsLoading(false)
        return
      }
      await refresh().catch(() => undefined)
    })()
  }, [needsSession, refresh])

  const logout = useCallback(async () => {
    await logoutRequest().catch(() => undefined)
    resetWelcome()
    setSession(null)
  }, [])

  return (
    <AuthContext.Provider value={{ session, isLoading, isWaking, blockedMessage, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
