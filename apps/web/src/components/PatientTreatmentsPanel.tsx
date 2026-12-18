import { useState } from 'react'
import {
  patientTreatments,
  treatmentStatusLabels,
  type PatientTreatment,
  type TreatmentStatus,
} from '../lib/patientTreatments'
import type { Appointment } from '../types/schedule'
import EvaluationsPanel from './evaluation/EvaluationsPanel'
import AddPatientTreatmentForm from './AddPatientTreatmentForm'

const statusStyles: Record<TreatmentStatus, string> = {
  UNDER_TREATMENT: 'bg-rose-100 text-rose-800',
  TO_START: 'bg-sky-100 text-sky-800',
  FINISHED: 'bg-emerald-100 text-emerald-800',
}

const stepStyles = {
  COMPLETED: { dot: 'bg-emerald-500', label: 'Done' },
  SCHEDULED: { dot: 'bg-white ring-2 ring-slate-300', label: 'To do' },
  CANCELLED: { dot: 'bg-slate-300', label: 'Cancelled' },
}

/** A patient's treatments, grouped as under treatment, to start and finished. */
export default function PatientTreatmentsPanel({
  patientId,
  appointments,
  onSelect,
  onBooked,
}: {
  patientId: string
  appointments: Appointment[]
  onSelect: (appointment: Appointment) => void
  /** A treatment course was added from here. */
  onBooked: (appointments: Appointment[]) => void
}) {
  const [isAdding, setIsAdding] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [now] = useState(() => Date.now())
  const [showFinished, setShowFinished] = useState(false)
  const treatments = patientTreatments(appointments, now)
  const active = treatments.filter((treatment) => treatment.status !== 'FINISHED')
  const finished = treatments.filter((treatment) => treatment.status === 'FINISHED')
  const count = (status: TreatmentStatus) =>
    treatments.filter((treatment) => treatment.status === status).length

  return (
    <section
      aria-labelledby="patient-treatments-title"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="patient-treatments-title" className="text-lg font-bold text-slate-900">
            Treatments
          </h2>
          <p className="text-sm text-slate-500">
            {treatments.length === 0
              ? 'No treatments yet.'
              : 'Treatment courses and treatment appointments, by status.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {treatments.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              {(['UNDER_TREATMENT', 'TO_START', 'FINISHED'] as const).map((status) => (
                <span key={status} className={`rounded-full px-2.5 py-1 ${statusStyles[status]}`}>
                  {treatmentStatusLabels[status]}: {count(status)}
                </span>
              ))}
            </div>
          )}
          {!isAdding && (
            <button
              type="button"
              onClick={() => {
                setIsAdding(true)
                setNotice(null)
              }}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Add treatment
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900">
          {notice}
        </p>
      )}

      {isAdding && (
        <AddPatientTreatmentForm
          patientId={patientId}
          onCancel={() => setIsAdding(false)}
          onBooked={(booked) => {
            setIsAdding(false)
            const done = booked.filter((appointment) => appointment.status === 'COMPLETED').length
            setNotice(
              `Treatment added: ${booked.length} ${booked.length === 1 ? 'appointment' : 'appointments'} in the agenda` +
                (done > 0 ? `, ${done} already marked as done.` : '.'),
            )
            onBooked(booked)
          }}
        />
      )}

      {active.length > 0 && (
        <ul className="mt-4 grid gap-4 lg:grid-cols-2">
          {active.map((treatment) => (
            <TreatmentCard key={treatment.key} treatment={treatment} onSelect={onSelect} />
          ))}
        </ul>
      )}

      {finished.length > 0 && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowFinished((value) => !value)}
            aria-expanded={showFinished}
            className="text-sm font-semibold text-teal-700 hover:underline"
          >
            {showFinished
              ? 'Hide finished treatments'
              : `Show finished treatments (${finished.length})`}
          </button>
          {showFinished && (
            <ul className="mt-3 grid gap-4 lg:grid-cols-2">
              {finished.map((treatment) => (
                <TreatmentCard key={treatment.key} treatment={treatment} onSelect={onSelect} />
              ))}
            </ul>
          )}
        </div>
      )}

      <EvaluationsPanel patientId={patientId} embedded />
    </section>
  )
}

function TreatmentCard({
  treatment,
  onSelect,
}: {
  treatment: PatientTreatment
  onSelect: (appointment: Appointment) => void
}) {
  const isCourse = treatment.steps.length > 1 || treatment.steps[0]?.treatment !== null
  return (
    <li className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{treatment.name}</p>
          <p className="text-sm text-slate-500">
            {formatDate(treatment.startsAt)}
            {treatment.steps.length > 1 && ` – ${formatDate(treatment.endsAt)}`}
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[treatment.status]}`}
        >
          {treatmentStatusLabels[treatment.status]}
        </span>
      </div>

      {isCourse && treatment.total > 0 && (
        <div className="mt-3">
          <div className="flex justify-between text-xs font-semibold text-slate-500">
            <span>
              {treatment.done} of {treatment.total} done
            </span>
            {treatment.cancelled > 0 && <span>{treatment.cancelled} cancelled</span>}
          </div>
          <div
            className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label={`${treatment.name} progress`}
            aria-valuemin={0}
            aria-valuemax={treatment.total}
            aria-valuenow={treatment.done}
          >
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${(treatment.done / treatment.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      <ol className="mt-3 space-y-1">
        {treatment.steps.map((step) => (
          <li key={step.id}>
            <button
              type="button"
              onClick={() => onSelect(step)}
              className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50 ${
                step.id === treatment.next?.id ? 'bg-teal-50/60' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${stepStyles[step.status].dot}`}
              />
              <span className="min-w-0 flex-1 truncate">
                <span
                  className={
                    step.status === 'CANCELLED' ? 'text-slate-400 line-through' : 'text-slate-800'
                  }
                >
                  {stepName(step)}
                </span>
              </span>
              <span className="shrink-0 text-xs text-slate-500">
                {formatDate(step.startsAt)}
                {step.id === treatment.next?.id ? ' · next' : ` · ${stepStyles[step.status].label}`}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </li>
  )
}

/** "Injection 2" from "Joint therapy: Injection 2". */
function stepName(appointment: Appointment) {
  const prefix = appointment.treatment ? `${appointment.treatment.name}: ` : ''
  return prefix && appointment.title.startsWith(prefix)
    ? appointment.title.slice(prefix.length)
    : appointment.title
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}
