import type { CurrentUser } from '../api/identity'

/** The user already greeted in this browser tab (sessionStorage, so a new visit greets again). */
const WELCOMED_KEY = 'equora-welcomed'

/** True the first time a signed-in user opens the app in this tab. */
export function shouldWelcome(userId: string) {
  try {
    return sessionStorage.getItem(WELCOMED_KEY) !== userId
  } catch {
    return false
  }
}

export function markWelcomed(userId: string) {
  try {
    sessionStorage.setItem(WELCOMED_KEY, userId)
  } catch {
    // Storage unavailable: the greeting may show again, which is harmless.
  }
}

/** After signing in or out, greet again next time. */
export function resetWelcome() {
  try {
    sessionStorage.removeItem(WELCOMED_KEY)
  } catch {
    // Nothing to reset.
  }
}

/** "Dr. Carmen Cox" for vets (without doubling a "Dr." already in the name), otherwise the first name. */
export function greetingName(user: Pick<CurrentUser, 'name' | 'isVeterinarian'>) {
  const name = user.name.trim()
  if (!user.isVeterinarian) return name.split(/\s+/)[0] ?? name
  return /^(dr|dra)\.?\s/i.test(name) ? name : `Dr. ${name}`
}
