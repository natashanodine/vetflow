import { useEffect, useState } from 'react'
import { bookTreatment, getTreatments, previewTreatment } from '../api/schedule'
import { todayKey } from '../lib/clinicCalendar'
import type { Appointment, PlannedAppointment, Treatment } from '../types/schedule'
import TreatmentPreview from './TreatmentPreview'

/**
 * Adds a treatment course to a patient from their page: choose the plan and
 * the day it started (in the past too), and every appointment goes into the
 * agenda. Visits whose time has passed can be booked as already done.
 */
export default function AddPatientTreatmentForm({
  patientId,
  onCancel,
  onBooked,
}: {
  patientId: string
  onCancel: () => void
  onBooked: (appointments: Appointment[]) => void
}) {
  const [treatments, setTreatments] = useState<Treatment[] | null>(null)
  const [treatmentId, setTreatmentId] = useState('')
  const [startDate, setStartDate] = useState(todayKey)
  const [startTime, setStartTime] = useState('09:00')
  const [duration, setDuration] = useState(30)
  const [details, setDetails] = useState('')
  const [completePast, setCompletePast] = useState(true)
  const [preview, setPreview] = useState<PlannedAppointment[] | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openedAt] = useState(() => Date.now())

  const selected = treatments?.find((treatment) => treatment.id === treatmentId)
  const startsAt = startDate && startTime ? new Date(`${startDate}T${startTime}:00`) : null
  const startedAlready = startsAt !== null && startsAt.getTime() < openedAt
  const pastCount =
    preview?.filter((item) => new Date(item.startsAt).getTime() + duration * 60_000 <= openedAt)
      .length ?? 0

  useEffect(() => {
    let isActive = true
    getTreatments()
      .then((list) => {
        if (isActive) setTreatments(list)
      })
      .catch((loadError: unknown) => {
        if (!isActive) return
        setTreatments([])
        setError(loadError instanceof Error ? loadError.message : 'Unable to load treatment plans')
      })
    return () => {
      isActive = false
    }
  }, [])

  // The dates the course would get.
  useEffect(() => {
    if (!treatmentId || !startDate || !startTime) return
    let isActive = true
    const timer = setTimeout(() => {
      setIsPreviewing(true)
      previewTreatment(treatmentId, {
        startsAt: new Date(`${startDate}T${startTime}:00`).toISOString(),
        durationMinutes: duration,
        patientId,
        allowPast: true,
      })
        .then((result) => {
          if (!isActive) return
          setPreview(result.appointments)
          setPreviewError(null)
        })
        .catch((loadError: unknown) => {
          if (!isActive) return
          setPreview(null)
          setPreviewError(
            loadError instanceof Error ? loadError.message : 'Unable to plan the dates',
          )
        })
        .finally(() => {
          if (isActive) setIsPreviewing(false)
        })
    }, 350)
    return () => {
      isActive = false
      clearTimeout(timer)
    }
  }, [treatmentId, startDate, startTime, duration, patientId])

  async function handleSubmit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (!startsAt || !treatmentId) return
    if (previewError) {
      setError('Choose another start date or time.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      const result = await bookTreatment(treatmentId, {
        patientId,
        startsAt: startsAt.toISOString(),
        durationMinutes: duration,
        allowPast: true,
        completePast: startedAlready && completePast,
        ...(details.trim() && { details: details.trim() }),
      })
      onBooked(result.appointments)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to add the treatment')
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={(formEvent) => void handleSubmit(formEvent)}
      className="mt-4 space-y-4 rounded-xl border border-teal-200 bg-teal-50/30 p-4"
    >
      <p className="font-semibold text-slate-900">Add treatment</p>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {treatments !== null && treatments.length === 0 ? (
        <p className="text-sm text-slate-600">
          There are no treatment plans yet. Create one on the Treatment plans page first.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Treatment plan">
            <select
              name="treatmentPlan"
              required
              value={treatmentId}
              onChange={(event) => {
                setTreatmentId(event.target.value)
                setPreview(null)
                setPreviewError(null)
              }}
              disabled={isSaving || treatments === null}
              className={inputStyles}
            >
              <option value="">{treatments === null ? 'Loading…' : 'Choose a plan…'}</option>
              {treatments?.map((treatment) => (
                <option key={treatment.id} value={treatment.id}>
                  {treatment.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Started on">
            <input
              name="treatmentStart"
              type="date"
              required
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              disabled={isSaving}
              className={inputStyles}
            />
          </Field>
          <Field label="Time">
            <input
              name="treatmentTime"
              type="time"
              required
              step={900}
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              disabled={isSaving}
              className={inputStyles}
            />
          </Field>
          <Field label="Each visit (minutes)">
            <input
              name="treatmentDuration"
              type="number"
              min={5}
              max={480}
              step={5}
              required
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value) || 30)}
              disabled={isSaving}
              className={inputStyles}
            />
          </Field>
        </div>
      )}

      {selected && (
        <>
          <Field label="Notes for the first visit (optional)">
            <textarea
              name="treatmentDetails"
              rows={2}
              maxLength={5000}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              disabled={isSaving}
              className={inputStyles}
            />
          </Field>

          <TreatmentPreview
            treatment={selected}
            preview={preview}
            error={previewError}
            isLoading={isPreviewing}
          />

          {startedAlready && (
            <label className="flex items-start gap-2 rounded-lg bg-white p-3 text-sm text-slate-700 ring-1 ring-slate-200">
              <input
                type="checkbox"
                checked={completePast}
                onChange={(event) => setCompletePast(event.target.checked)}
                disabled={isSaving}
                className="mt-0.5 h-4 w-4 accent-teal-600"
              />
              <span>
                <span className="font-semibold">Mark visits that already happened as done</span>
                <span className="block text-slate-500">
                  {pastCount === 0
                    ? 'This treatment started earlier; its visits so far will be marked as done.'
                    : `${pastCount} ${pastCount === 1 ? 'visit is' : 'visits are'} before now and will be marked as done.`}
                </span>
              </span>
            </label>
          )}
        </>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving || !selected || isPreviewing || Boolean(previewError)}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {isSaving ? 'Adding…' : 'Add to agenda'}
        </button>
      </div>
    </form>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  )
}

const inputStyles =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100'
