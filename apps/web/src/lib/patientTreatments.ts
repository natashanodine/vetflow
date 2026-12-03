import type { Appointment } from '../types/schedule'

export type TreatmentStatus = 'UNDER_TREATMENT' | 'TO_START' | 'FINISHED'

export interface PatientTreatment {
  key: string
  name: string
  status: TreatmentStatus
  /** Its appointments, in date order (cancelled ones included). */
  steps: Appointment[]
  done: number
  /** Not counting cancelled appointments. */
  total: number
  cancelled: number
  next: Appointment | null
  startsAt: string
  endsAt: string
}

export const treatmentStatusLabels: Record<TreatmentStatus, string> = {
  UNDER_TREATMENT: 'Under treatment',
  TO_START: 'To start',
  FINISHED: 'Finished',
}

/**
 * A patient's treatments, from their appointments: each booked treatment
 * course, plus single "Treatment" appointments.
 * - To start: nothing done yet and the first visit is still ahead.
 * - Under treatment: started (a visit done or already due) with visits left.
 * - Finished: no visits left to do.
 */
export function patientTreatments(appointments: Appointment[], now = Date.now()) {
  const groups = new Map<string, { name: string; steps: Appointment[] }>()
  for (const appointment of appointments) {
    const key =
      appointment.treatment?.seriesId ??
      (appointment.category === 'TREATMENT' ? appointment.id : null)
    if (!key) continue
    const group = groups.get(key) ?? {
      name: appointment.treatment?.name ?? appointment.title,
      steps: [],
    }
    group.steps.push(appointment)
    groups.set(key, group)
  }

  const treatments: PatientTreatment[] = []
  for (const [key, group] of groups) {
    const steps = group.steps.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    const done = steps.filter((step) => step.status === 'COMPLETED').length
    const cancelled = steps.filter((step) => step.status === 'CANCELLED').length
    const remaining = steps.filter((step) => step.status === 'SCHEDULED')
    const startedAlready = remaining.some((step) => new Date(step.startsAt).getTime() <= now)
    const status: TreatmentStatus =
      remaining.length === 0
        ? 'FINISHED'
        : done === 0 && !startedAlready
          ? 'TO_START'
          : 'UNDER_TREATMENT'
    treatments.push({
      key,
      name: group.name,
      status,
      steps,
      done,
      total: steps.length - cancelled,
      cancelled,
      next: remaining[0] ?? null,
      startsAt: steps[0]!.startsAt,
      endsAt: steps.at(-1)!.startsAt,
    })
  }

  const order: Record<TreatmentStatus, number> = { UNDER_TREATMENT: 0, TO_START: 1, FINISHED: 2 }
  return treatments.sort(
    (a, b) =>
      order[a.status] - order[b.status] ||
      (a.status === 'FINISHED'
        ? b.endsAt.localeCompare(a.endsAt)
        : a.startsAt.localeCompare(b.startsAt)),
  )
}
