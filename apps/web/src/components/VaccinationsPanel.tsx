import { useEffect, useRef, useState } from 'react'
import { deleteVaccination, getVaccinations, getVaccineTypes } from '../api/clinic'
import { useCan } from '../auth/hooks'
import { todayKey } from '../lib/clinicCalendar'
import {
  draftProblem,
  dueState,
  formatVaccineDate,
  latestDoseIds,
  newVaccineDraft,
  saveVaccineDraft,
  type VaccineDraft,
} from '../lib/vaccines'
import type { PatientVaccinations, VaccineDueStatus, VaccineType } from '../types/clinic'
import VaccineAlerts from './VaccineAlerts'
import VaccineEntryFields from './VaccineEntryFields'

const statusStyles = {
  overdue: 'bg-red-100 text-red-800',
  soon: 'bg-amber-100 text-amber-900',
  ok: 'bg-emerald-50 text-emerald-800',
  none: 'bg-slate-100 text-slate-600',
}

/**
 * A patient's vaccines: overdue / coming-up alerts, the doses given, and a
 * form to record one. Inside an appointment it lists that visit's doses only
 * and records new ones against the visit.
 */
export default function VaccinationsPanel({
  patientId,
  appointmentId,
  appointmentDate,
  onStatusChange,
}: {
  patientId: string
  /** Set inside an appointment. */
  appointmentId?: string
  /** "YYYY-MM-DD" of the appointment: the default "given on" date. */
  appointmentDate?: string
  onStatusChange?: (status: VaccineDueStatus) => void
}) {
  const canEdit = useCan('editRecords')
  const [data, setData] = useState<PatientVaccinations | null>(null)
  const [vaccines, setVaccines] = useState<VaccineType[]>([])
  const [draft, setDraft] = useState<VaccineDraft | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const nextKey = useRef(1)
  const today = todayKey()
  const defaultGivenOn = appointmentDate && appointmentDate < today ? appointmentDate : today
  const inAppointment = Boolean(appointmentId)

  async function reload() {
    const fresh = await getVaccinations(patientId)
    setData(fresh)
    onStatusChange?.(fresh)
  }

  useEffect(() => {
    let isActive = true
    getVaccinations(patientId)
      .then((fresh) => {
        if (!isActive) return
        setData(fresh)
        onStatusChange?.(fresh)
      })
      .catch((loadError: unknown) => {
        if (!isActive) return
        setData({ vaccinations: [], overdue: [], dueSoon: [] })
        setError(loadError instanceof Error ? loadError.message : 'Unable to load vaccines')
      })
    getVaccineTypes()
      .then((list) => {
        if (isActive) setVaccines(list)
      })
      .catch(() => undefined)
    return () => {
      isActive = false
    }
    // onStatusChange is a notification only; reloading on its identity isn't wanted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId])

  async function handleSave() {
    if (!draft) return
    const problem = draft.choice ? draftProblem(draft, vaccines) : 'Choose a vaccine.'
    if (problem) {
      setError(problem)
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      const { vaccination, addedType } = await saveVaccineDraft(
        patientId,
        draft,
        vaccines,
        appointmentId,
      )
      if (addedType) {
        setVaccines((list) => [...list, addedType].sort((a, b) => a.name.localeCompare(b.name)))
      }
      setDraft(null)
      setNotice(
        `${vaccination.name} recorded${addedType ? ' and added to the vaccine list' : ''}.`,
      )
      await reload()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to record the vaccine')
    } finally {
      setIsSaving(false)
    }
  }

  async function remove(vaccinationId: string) {
    setError(null)
    try {
      await deleteVaccination(vaccinationId)
      setPendingDeleteId(null)
      await reload()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the vaccine')
    }
  }

  const all = data?.vaccinations ?? []
  const shown = inAppointment ? all.filter((item) => item.appointmentId === appointmentId) : all
  const latest = latestDoseIds(all)

  return (
    <section
      aria-labelledby={`vaccines-title-${appointmentId ?? patientId}`}
      className={
        inAppointment
          ? 'mt-6 rounded-xl border border-slate-200 p-4'
          : 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id={`vaccines-title-${appointmentId ?? patientId}`}
            className={inAppointment ? 'font-bold text-slate-900' : 'text-lg font-bold text-slate-900'}
          >
            {inAppointment ? 'Vaccines at this visit' : 'Vaccines'}
          </h2>
          {!inAppointment && (
            <p className="text-sm text-slate-500">
              {data === null
                ? 'Loading…'
                : all.length === 0
                  ? 'No vaccines recorded yet.'
                  : 'Only each vaccine’s latest dose sets the next reminder.'}
            </p>
          )}
        </div>
        {canEdit && draft === null && (
          <button
            type="button"
            onClick={() => {
              setNotice(null)
              setError(null)
              setDraft(newVaccineDraft(nextKey.current++, defaultGivenOn))
            }}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            {inAppointment ? 'Add vaccine given' : 'Record vaccine'}
          </button>
        )}
      </div>

      {data && <VaccineAlerts status={data} className="mt-4" />}

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900">
          {notice}
        </p>
      )}

      {draft && (
        <div className="mt-4 space-y-3">
          <VaccineEntryFields
            draft={draft}
            vaccines={vaccines}
            label="New vaccine"
            maxDate={today}
            disabled={isSaving}
            onChange={setDraft}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(null)
                setError(null)
              }}
              disabled={isSaving}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {isSaving ? 'Saving…' : 'Save vaccine'}
            </button>
          </div>
        </div>
      )}

      {shown.length > 0 ? (
        <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {shown.map((vaccination) => {
            const isLatest = latest.has(vaccination.id)
            const state = isLatest ? dueState(vaccination.nextDueOn, today) : 'none'
            return (
              <li key={vaccination.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{vaccination.name}</p>
                  <p className="text-sm text-slate-500">
                    Given {formatVaccineDate(vaccination.givenOn)}
                    {vaccination.givenByName && ` · ${vaccination.givenByName}`}
                  </p>
                  {vaccination.notes && <p className="text-sm text-slate-600">{vaccination.notes}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[state]}`}>
                    {!isLatest
                      ? 'Replaced by a later dose'
                      : !vaccination.nextDueOn
                        ? 'No booster'
                        : state === 'overdue'
                          ? `Overdue since ${formatVaccineDate(vaccination.nextDueOn)}`
                          : state === 'soon'
                            ? `Due ${formatVaccineDate(vaccination.nextDueOn)}`
                            : `Next ${formatVaccineDate(vaccination.nextDueOn)}`}
                  </span>
                  {canEdit &&
                    (pendingDeleteId === vaccination.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void remove(vaccination.id)}
                          className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700"
                        >
                          Keep
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Delete ${vaccination.name} given ${formatVaccineDate(vaccination.givenOn)}`}
                        onClick={() => setPendingDeleteId(vaccination.id)}
                        className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        Delete
                      </button>
                    ))}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        inAppointment &&
        data && <p className="mt-3 text-sm text-slate-500">No vaccines recorded at this visit.</p>
      )}
    </section>
  )
}
