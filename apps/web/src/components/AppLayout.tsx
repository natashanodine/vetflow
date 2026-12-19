import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/hooks'
import { can, roleLabels } from '../lib/permissions'
import { markWelcomed, shouldWelcome } from '../lib/welcome'
import { EquoraMark } from './EquoraMark'
import WelcomeSplash from './WelcomeSplash'

const navigation = [
  { label: 'Dashboard', path: '/app/dashboard' },
  { label: 'Agenda', path: '/app/agenda' },
  { label: 'Patients', path: '/app/patients' },
  { label: 'Under care', path: '/app/under-care' },
  { label: 'Owners', path: '/app/owners' },
  { label: 'Treatment plans', path: '/app/treatments' },
  { label: 'Medicines', path: '/app/medicines' },
  { label: 'Services', path: '/app/services' },
]

const KEEP_AWAKE_MS = 10 * 60 * 1000

export default function AppLayout() {
  const { session, isLoading, isWaking, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  // The full-screen greeting: once per visit, when the app opens for a
  // signed-in user (right after signing in, or coming back still signed in).
  const userId = session?.user.id ?? null
  const [seenUserId, setSeenUserId] = useState<string | null>(null)
  const [welcomeFor, setWelcomeFor] = useState<string | null>(null)
  if (userId !== seenUserId) {
    // Decided while rendering, so the app never flashes before the greeting.
    setSeenUserId(userId)
    setWelcomeFor(userId && shouldWelcome(userId) ? userId : null)
  }
  useEffect(() => {
    if (welcomeFor) markWelcomed(welcomeFor)
  }, [welcomeFor])

  // Free hosting puts the services to sleep after about 15 quiet minutes, e.g.
  // while someone fills in a long form. A light check every 10 minutes keeps
  // them awake while the app is open on screen.
  const isSignedIn = Boolean(session)
  useEffect(() => {
    if (!isSignedIn) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetch('/api/wake?once', { cache: 'no-store' }).catch(() => undefined)
      }
    }, KEEP_AWAKE_MS)
    return () => window.clearInterval(timer)
  }, [isSignedIn])

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-100 px-6 text-center text-slate-500">
        {isWaking ? (
          <div role="status">
            <p className="font-semibold text-slate-700">Starting up the clinic system…</p>
            <p className="mt-2 text-sm">
              After a quiet period this can take a minute or two.
            </p>
          </div>
        ) : (
          'Loading…'
        )}
      </div>
    )
  }
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  const { user, clinic } = session
  const items = can(user.role, 'manageTeam')
    ? [...navigation, { label: 'Team', path: '/app/team' }]
    : navigation

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 print:bg-white">
      {welcomeFor === user.id && <WelcomeSplash user={user} onDone={() => setWelcomeFor(null)} />}
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Link to="/app/dashboard" className="flex items-center gap-3">
            <EquoraMark className="h-11 w-11" />
            <span>
              <span className="block text-xl font-bold text-teal-600">Equora</span>
              <span className="block text-sm text-slate-500">{clinic.name}</span>
            </span>
          </Link>

          <nav className="flex flex-wrap gap-0.5">
            {items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  [
                    'rounded-lg px-2.5 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/app/account"
              title="My account"
              className="hidden rounded-lg px-2 py-1 text-right transition hover:bg-slate-100 sm:block"
            >
              <span className="block text-sm font-semibold text-slate-800">
                {user.name}
              </span>
              <span className="block text-xs text-slate-500">
                {roleLabels[user.role]} · My account
              </span>
            </Link>
            <button
              type="button"
              onClick={() => {
                // Leave the app first so it doesn't bounce to the login page.
                navigate('/', { replace: true })
                void logout()
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  )
}
