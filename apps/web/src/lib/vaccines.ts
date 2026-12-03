import {
  createVaccination,
  createVaccineType,
  getVaccineTypes,
} from '../api/clinic'
import { ApiError } from '../api/http'
import type {
  Vaccination,
  VaccineIntervalUnit,
  VaccineType,
} from '../types/clinic'

export const intervalUnits: { value: VaccineIntervalUnit; one: string; many: string }[] = [
  { value: 'DAYS', one: 'day', many: 'days' },
  { value: 'WEEKS', one: 'week', many: 'weeks' },
  { value: 'MONTHS', one: 'month', many: 'months' },
  { value: 'YEARS', one: 'year', many: 'years' },
]

/** e.g. "Every 6 months", or "One dose" when it doesn't repeat. */
export function describeVaccineInterval(vaccine: Pick<VaccineType, 'repeats' | 'intervalValue' | 'intervalUnit'>) {
  if (!vaccine.repeats || !vaccine.intervalValue || !vaccine.intervalUnit) return 'One dose'
  const unit = intervalUnits.find((item) => item.value === vaccine.intervalUnit)!
  return vaccine.intervalValue === 1
    ? `Every ${unit.one}`
    : `Every ${vaccine.intervalValue} ${unit.many}`
}

/** A date plus an interval, e.g. 2026-01-31 + 1 month = 2026-02-28. */
export function addInterval(dateKey: string, value: number, unit: VaccineIntervalUnit) {
  const [year, month, day] = dateKey.split('-').map(Number) as [number, number, number]
  let result: Date
  if (unit === 'DAYS' || unit === 'WEEKS') {
    result = new Date(Date.UTC(year, month - 1, day + (unit === 'DAYS' ? value : value * 7)))
  } else {
    const months = unit === 'MONTHS' ? value : value * 12
    result = new Date(Date.UTC(year, month - 1 + months, 1))
    const lastDay = new Date(
      Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
    ).getUTCDate()
    result.setUTCDate(Math.min(day, lastDay))
  }
  return result.toISOString().slice(0, 10)
}

/** e.g. "3 Dec 2026" */
export function formatVaccineDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(year!, month! - 1, day))
}

/** "overdue" | "soon" (within 30 days) | "ok" | "none" (no next dose). */
export function dueState(nextDueOn: string | null, today: string) {
  if (!nextDueOn) return 'none' as const
  if (nextDueOn < today) return 'overdue' as const
  if (nextDueOn <= addInterval(today, 30, 'DAYS')) return 'soon' as const
  return 'ok' as const
}

/** The ids of each vaccine's latest dose: only those still need a reminder. */
export function latestDoseIds(vaccinations: Vaccination[]) {
  const latest = new Map<string, Vaccination>()
  for (const vaccination of vaccinations) {
    const key = vaccination.name.trim().toLowerCase()
    const current = latest.get(key)
    if (!current || vaccination.givenOn > current.givenOn) latest.set(key, vaccination)
  }
  return new Set([...latest.values()].map((vaccination) => vaccination.id))
}

/** One vaccine being recorded (a row of the "vaccines given" form). */
export interface VaccineDraft {
  key: number
  /** A vaccine type id, 'other', or '' (nothing chosen yet). */
  choice: string
  otherName: string
  otherRepeats: boolean
  otherIntervalValue: number
  otherIntervalUnit: VaccineIntervalUnit
  /** Add an "other" vaccine to the clinic's vaccine list. */
  saveToList: boolean
  givenOn: string
  nextDueOn: string
  /** The next-due date was changed by hand, so stop working it out. */
  nextDueEdited: boolean
  notes: string
}

export function newVaccineDraft(key: number, givenOn: string): VaccineDraft {
  return {
    key,
    choice: '',
    otherName: '',
    otherRepeats: true,
    otherIntervalValue: 1,
    otherIntervalUnit: 'YEARS',
    saveToList: true,
    givenOn,
    nextDueOn: '',
    nextDueEdited: false,
    notes: '',
  }
}

/** The vaccine's name and interval, from the list or the "other" fields. */
export function draftVaccine(draft: VaccineDraft, vaccines: VaccineType[]) {
  if (draft.choice === 'other') {
    return {
      name: draft.otherName.trim(),
      repeats: draft.otherRepeats,
      intervalValue: draft.otherRepeats ? draft.otherIntervalValue : null,
      intervalUnit: draft.otherRepeats ? draft.otherIntervalUnit : null,
    }
  }
  return vaccines.find((vaccine) => vaccine.id === draft.choice) ?? null
}

/** The next-due date worked out from the vaccine's interval ('' if it doesn't repeat). */
export function suggestedNextDue(draft: VaccineDraft, vaccines: VaccineType[]) {
  const vaccine = draftVaccine(draft, vaccines)
  if (!vaccine?.repeats || !vaccine.intervalValue || !vaccine.intervalUnit || !draft.givenOn) {
    return ''
  }
  return addInterval(draft.givenOn, vaccine.intervalValue, vaccine.intervalUnit)
}

/** Why a draft can't be saved yet, or null. Empty rows (nothing chosen) are skipped. */
export function draftProblem(draft: VaccineDraft, vaccines: VaccineType[]) {
  if (!draft.choice) return null
  const vaccine = draftVaccine(draft, vaccines)
  if (!vaccine || !vaccine.name) return 'Enter the vaccine’s name.'
  if (draft.choice === 'other' && draft.otherRepeats && !(draft.otherIntervalValue >= 1)) {
    return `${vaccine.name}: say how often it has to be repeated.`
  }
  if (!draft.givenOn) return `${vaccine.name}: enter the date it was given.`
  if (draft.nextDueOn && draft.nextDueOn <= draft.givenOn) {
    return `${vaccine.name}: the next dose must be after the date given.`
  }
  return null
}

/**
 * Saves one vaccine given: adds an "other" vaccine to the clinic's list first
 * when asked (reusing it if it's already there), then records the dose.
 */
export async function saveVaccineDraft(
  patientId: string,
  draft: VaccineDraft,
  vaccines: VaccineType[],
  appointmentId?: string,
) {
  const vaccine = draftVaccine(draft, vaccines)
  if (!vaccine) throw new Error('Choose a vaccine')
  let vaccineTypeId: string | null = 'id' in vaccine ? vaccine.id : null
  let addedType: VaccineType | null = null

  if (draft.choice === 'other' && draft.saveToList) {
    try {
      addedType = await createVaccineType({
        name: vaccine.name,
        repeats: vaccine.repeats,
        intervalValue: vaccine.intervalValue,
        intervalUnit: vaccine.intervalUnit,
      })
      vaccineTypeId = addedType.id
    } catch (error) {
      // Already in the list (someone added it meanwhile): use that one.
      if (!(error instanceof ApiError) || error.status !== 409) throw error
      const existing = (await getVaccineTypes()).find(
        (item) => item.name.toLowerCase() === vaccine.name.toLowerCase(),
      )
      vaccineTypeId = existing?.id ?? null
    }
  }

  const vaccination = await createVaccination(patientId, {
    name: vaccine.name,
    givenOn: draft.givenOn,
    vaccineTypeId,
    nextDueOn: draft.nextDueOn || null,
    notes: draft.notes.trim() || null,
    ...(appointmentId && { appointmentId }),
  })
  return { vaccination, addedType }
}
