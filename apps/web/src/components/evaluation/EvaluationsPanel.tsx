import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  deleteEvaluation,
  getEvaluations,
  getPatientEvaluations,
  type EvaluationSummary,
} from '../../api/evaluations'
import { useCan } from '../../auth/hooks'

const formatDay = (key: string) =>
  new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${key}T00:00:00Z`))

/**
 * Rehab evaluations: the clinic's recent ones (Treatment plans page) or one
 * patient's (inside the patient's Treatments).
 */
export default function EvaluationsPanel({
  patientId,
  embedded = false,
}: {
  patientId?: string
  /** Shown inside another panel: no card of its own. */
  embedded?: boolean
}) {
  const canEdit = useCan('editRecords')
  const [evaluations, setEvaluations] = useState<EvaluationSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = patientId ? getPatientEvaluations(patientId) : getEvaluations()
    load
      .then((loaded) => active && setEvaluations(loaded))
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load evaluations')
      })
    return () => {
      active = false
    }
  }, [patientId])

  async function remove(evaluation: EvaluationSummary) {
    const what = `the evaluation of ${formatDay(evaluation.examinedOn)}`
    if (!window.confirm(`Delete ${what}?`)) return
    if (!window.confirm('Are you sure? This cannot be undone. Booked sessions stay in the agenda.')) return
    try {
      await deleteEvaluation(evaluation.id)
      setEvaluations((list) => list?.filter((item) => item.id !== evaluation.id) ?? null)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete the evaluation')
    }
  }

  const newLink = patientId ? `/app/evaluations/new?patientId=${patientId}` : '/app/evaluations/new'

  return (
    <section
      aria-labelledby={`evaluations-title${patientId ? '-patient' : ''}`}
      className={embedded ? 'mt-6 border-t border-slate-100 pt-5' : 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id={`evaluations-title${patientId ? '-patient' : ''}`}
            className={`${embedded ? 'text-base' : 'text-lg'} font-bold text-slate-900`}
          >
            Evaluations
          </h2>
          <p className="text-sm text-slate-500">
            Rehabilitation baseline examinations and the rehab plans booked from them.
          </p>
        </div>
        {canEdit && (
          <Link
            to={newLink}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              embedded
                ? 'border border-teal-600 text-teal-700 hover:bg-teal-50'
                : 'bg-teal-600 text-white hover:bg-teal-700'
            }`}
          >
            New rehab evaluation
          </Link>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {evaluations === null && !error ? (
        <p className="mt-3 text-sm text-slate-500">Loading…</p>
      ) : evaluations && evaluations.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No evaluations yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {evaluations?.map((evaluation) => (
            <li key={evaluation.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <Link
                to={`/app/evaluations/${evaluation.id}`}
                className="min-w-0 flex-1 font-semibold text-slate-900 hover:text-teal-700"
              >
                {!patientId && evaluation.patientName ? `${evaluation.patientName} · ` : ''}
                Rehab baseline · {formatDay(evaluation.examinedOn)}
                {evaluation.vetName && (
                  <span className="font-normal text-slate-500"> · {evaluation.vetName}</span>
                )}
              </Link>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  evaluation.status === 'COMPLETED'
                    ? 'bg-teal-50 text-teal-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                {evaluation.status === 'COMPLETED' ? 'Completed' : 'Draft'}
              </span>
              {evaluation.seriesId && (
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">
                  Sessions booked
                </span>
              )}
              <Link
                to={`/app/evaluations/${evaluation.id}/report`}
                className="text-sm font-semibold text-teal-700 hover:underline"
              >
                PDF
              </Link>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void remove(evaluation)}
                  className="text-sm font-semibold text-red-700 hover:underline"
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
