import type { CurrentUser } from '../api/identity'

/** Set by the login page; the app shows the welcome screen once and clears it. */
export const WELCOME_KEY = 'equora-show-welcome'

export function requestWelcome() {
  try {
    sessionStorage.setItem(WELCOME_KEY, '1')
  } catch {
    // Storage can be unavailable (private mode); then there's just no welcome.
  }
}

/** True right after signing in, until clearWelcome() is called. */
export function welcomeRequested() {
  try {
    return sessionStorage.getItem(WELCOME_KEY) === '1'
  } catch {
    return false
  }
}

export function clearWelcome() {
  try {
    sessionStorage.removeItem(WELCOME_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** "Dr. Carmen Cox" for vets (without doubling a "Dr." already in the name), otherwise the first name. */
export function greetingName(user: Pick<CurrentUser, 'name' | 'isVeterinarian'>) {
  const name = user.name.trim()
  if (!user.isVeterinarian) return name.split(/\s+/)[0] ?? name
  return /^(dr|dra)\.?\s/i.test(name) ? name : `Dr. ${name}`
}
