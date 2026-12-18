import { useEffect, useState } from 'react'
import type { CurrentUser } from '../api/identity'
import { greetingName } from '../lib/welcome'
import { EquoraMark } from './EquoraMark'

/** How long the welcome stays before it fades away. */
const SHOW_MS = 3_000
const FADE_MS = 600

/** A full-screen welcome after signing in; click or press any key to skip. */
export default function WelcomeSplash({ user, onDone }: { user: CurrentUser; onDone: () => void }) {
  const [isLeaving, setIsLeaving] = useState(false)

  useEffect(() => {
    const leave = window.setTimeout(() => setIsLeaving(true), SHOW_MS)
    const skip = () => setIsLeaving(true)
    window.addEventListener('keydown', skip)
    return () => {
      window.clearTimeout(leave)
      window.removeEventListener('keydown', skip)
    }
  }, [])

  useEffect(() => {
    if (!isLeaving) return
    const done = window.setTimeout(onDone, FADE_MS)
    return () => window.clearTimeout(done)
  }, [isLeaving, onDone])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome"
      onClick={() => setIsLeaving(true)}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-gradient-to-br from-teal-800 via-teal-700 to-teal-500 px-6 text-center text-white transition-opacity duration-[600ms] print:hidden ${
        isLeaving ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="welcome-rise flex flex-col items-center">
        <EquoraMark className="h-24 w-24 bg-white shadow-xl md:h-28 md:w-28" />
        <p className="mt-10 text-4xl font-bold tracking-tight md:text-6xl">
          Welcome, {greetingName(user)}!
        </p>
        <p className="mt-4 text-xl text-teal-50 md:text-2xl">Hope you’re having a great day!</p>
      </div>
      <p className="absolute bottom-8 text-sm text-teal-100/80">Click anywhere to continue</p>
    </div>
  )
}
