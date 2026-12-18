import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getEvaluation, type Evaluation } from '../../api/evaluations'
import { getAppointments } from '../../api/schedule'
import { EquoraMark } from '../../components/EquoraMark'
import {
  conclusionLabel,
  conclusionOptions,
  describeIntervention,
  flexibilityTests,
  functionalLimitations,
  gaitGroups,
  generalPostureItems,
  hasNeuroAbnormality,
  interventionName,
  lamenessItems,
  mediaViews,
  muscleRegions,
  musclesNeedingAttention,
  neuroItems,
  painOrRestrictedAreas,
  palpationRegions,
  posturalAbnormalityItems,
  rehabParameters,
  rehabScoreSummary,
  romJoints,
  withDefaults,
  type Choice,
  type RehabData,
  type Sides,
} from '../../lib/rehabEvaluation'
import { todayKey } from '../../lib/clinicCalendar'
import type { Appointment } from '../../types/schedule'

const formatDay = (key: string) =>
  new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${key}T00:00:00Z`),
  )
const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))

const filled = (items: string[]) => items.map((item) => item.trim()).filter(Boolean)
const hasChoice = (choice: Choice | undefined) => Boolean(choice && (choice.value || choice.note.trim()))
const hasSides = (row: Sides | undefined) => Boolean(row && (row.left || row.right || row.note.trim()))

function ReportSection({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid-page space-y-3 border-t border-slate-200 pt-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-teal-600 text-sm text-white print:bg-teal-600">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Empty() {
  return <p className="text-sm italic text-slate-400">Not recorded.</p>
}

function Pairs({ items }: { items: [string, ReactNode][] }) {
  const shown = items.filter(([, value]) => value !== '' && value !== null && value !== undefined)
  if (shown.length === 0) return <Empty />
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {shown.map(([label, value]) => (
        <div key={label} className="break-inside-avoid">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
          <dd className="text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return <Empty />
  return (
    <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-800">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  )
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  if (rows.length === 0) return <Empty />
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 print:bg-slate-50">
          {head.map((cell) => (
            <th key={cell} className="border border-slate-200 px-2 py-1.5">
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="break-inside-avoid">
            {row.map((cell, cellIndex) => (
              <td
                key={cellIndex}
                className={`border border-slate-200 px-2 py-1.5 align-top ${cellIndex === 0 ? 'font-semibold text-slate-700' : 'text-slate-800'}`}
              >
                {cell || '—'}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function choiceRows(rows: readonly (readonly [string, string, ...unknown[]])[], values: Record<string, Choice>) {
  return rows
    .filter(([key]) => hasChoice(values[key]))
    .map(([key, label]) => [label, values[key]!.value, values[key]!.note])
}

function sidesRows(rows: readonly (readonly [string, string, ...unknown[]])[], values: Record<string, Sides>) {
  return rows
    .filter(([key]) => hasSides(values[key]))
    .map(([key, label]) => [label, values[key]!.left, values[key]!.right, values[key]!.note])
}

export default function EvaluationReportPage() {
  const { evaluationId } = useParams()
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const [sessions, setSessions] = useState<Appointment[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!evaluationId) return
    let active = true
    getEvaluation(evaluationId)
      .then(async (loaded) => {
        if (!active) return
        setEvaluation(loaded)
        if (loaded.seriesId) {
          const appointments = await getAppointments({ patientId: loaded.patientId })
          if (active) {
            setSessions(
              appointments
                .filter((appointment) => appointment.treatment?.seriesId === loaded.seriesId)
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
            )
          }
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load the report')
      })
    return () => {
      active = false
    }
  }, [evaluationId])

  // The PDF's file name comes from the page title.
  useEffect(() => {
    if (!evaluation) return
    const previous = document.title
    const name = evaluation.data.patientSnapshot?.name ?? evaluation.patientName ?? 'Patient'
    document.title = `Rehabilitation evaluation – ${name} – ${evaluation.examinedOn}`
    return () => {
      document.title = previous
    }
  }, [evaluation])

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        {error}
      </p>
    )
  }
  if (!evaluation) return <p className="text-slate-500">Loading report…</p>

  const data: RehabData = withDefaults(evaluation.data, todayKey())
  const snapshot = data.patientSnapshot
  const history = data.history
  const scores = rehabScoreSummary(data)
  const plan = data.plan
  const interventions = plan.interventions.filter((item) => item.type)
  const photos = mediaViews.filter(([key, , kind]) => kind === 'photo' && data.media[key]?.attachmentUrl)
  const videos = mediaViews.filter(([key, , kind]) => kind === 'video' && data.media[key]?.link.trim())

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to={`/app/evaluations/${evaluation.id}`}
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          ← Back to the evaluation
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700"
        >
          Download PDF
        </button>
      </div>
      <p className="text-sm text-slate-500 print:hidden">
        In the print window choose <strong>Save as PDF</strong> as the destination.
      </p>

      <article className="mx-auto max-w-4xl space-y-6 rounded-2xl bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-4 border-teal-600 pb-5">
          <div className="flex items-center gap-4">
            <EquoraMark className="h-16 w-16" />
            <div>
              <p className="text-2xl font-bold tracking-wide text-teal-700">EQUORA</p>
              <p className="text-sm text-slate-500">Medicina equina</p>
            </div>
          </div>
          <div className="text-right">
            <h1 className="text-xl font-bold text-slate-900">Rehabilitation Baseline Examination</h1>
            <p className="text-sm text-slate-600">{formatDay(evaluation.examinedOn)}</p>
            {evaluation.vetName && (
              <p className="text-sm font-semibold text-slate-800">{evaluation.vetName}</p>
            )}
            {evaluation.status === 'DRAFT' && (
              <p className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                DRAFT
              </p>
            )}
          </div>
        </header>

        <ReportSection number={1} title="Patient information">
          <Pairs
            items={[
              ['Horse', snapshot?.name ?? evaluation.patientName ?? ''],
              ['Owner', snapshot?.owner ?? ''],
              ['Hacienda / Finca', snapshot?.farm ?? ''],
              ['Breed', snapshot?.breed ?? ''],
              ['Age', snapshot?.age ?? ''],
              ['Sex', snapshot?.sex ?? ''],
              ['Color', snapshot?.color ?? ''],
              [
                'Discipline / intended use',
                data.info.discipline === 'Other' ? data.info.disciplineOther : data.info.discipline,
              ],
              ['Body condition score', data.info.bcs ? `${data.info.bcs} / 9` : ''],
              ['Date of examination', formatDay(evaluation.examinedOn)],
              ['Veterinarian', evaluation.vetName ?? ''],
            ]}
          />
        </ReportSection>

        <ReportSection number={2} title="Medical history">
          <Pairs
            items={[
              ['Primary reason for rehabilitation', history.primaryReason.trim()],
              ['Previous injuries', filled(history.previousInjuries).join('; ')],
              ['Previous surgeries', filled(history.previousSurgeries).join('; ')],
              ['Previous lameness', filled(history.previousLameness).join('; ')],
              [
                'Current medications',
                history.medications
                  .filter((m) => m.name.trim())
                  .map((m) => [m.name, m.dose, m.frequency].filter((part) => part.trim()).join(' · '))
                  .join('; '),
              ],
              ['Previous rehabilitation treatments', filled(history.previousRehab).join('; ')],
              ['Current exercise routine', history.exerciseRoutine.trim()],
              ['Competition / training level', history.competitionLevel],
              [
                'Duration of current problem',
                history.problemDurationValue
                  ? `${history.problemDurationValue} ${history.problemDurationUnit.toLowerCase()}`
                  : '',
              ],
              [
                'Previous diagnostic imaging',
                history.imaging
                  .filter((item) => item.type || item.findings.trim())
                  .map((item) => [item.type, item.date, item.findings].filter(Boolean).join(' · '))
                  .join('; '),
              ],
              ['Changes in performance', history.ownerPerformance.trim()],
              ['Changes in behavior', history.ownerBehavior.trim()],
              ['Stiffness', history.ownerStiffness.trim()],
              ['Difficulty with specific movements', history.ownerMovements.trim()],
              ['Exercise intolerance', history.ownerExerciseIntolerance.trim()],
            ]}
          />
        </ReportSection>

        <ReportSection number={3} title="Static postural assessment">
          <h3 className="text-sm font-bold text-slate-700">General posture</h3>
          <Table head={['Item', 'Finding', 'Note']} rows={choiceRows(generalPostureItems, data.posture.general)} />
          <h3 className="text-sm font-bold text-slate-700">Muscle symmetry and development</h3>
          <Table head={['Region', 'Left', 'Right', 'Note']} rows={sidesRows(muscleRegions, data.posture.muscles)} />
          <h3 className="text-sm font-bold text-slate-700">Postural abnormalities</h3>
          <Table
            head={['Abnormality', 'Present', 'Note']}
            rows={choiceRows(posturalAbnormalityItems, data.posture.abnormalities)}
          />
        </ReportSection>

        <ReportSection number={4} title="Musculoskeletal palpation">
          <p className="text-xs text-slate-500">
            Pain scale: 0 no response · 1 mild · 2 moderate · 3 marked sensitivity / avoidance
          </p>
          <Table
            head={['Anatomical region', 'Pain (0–3)', 'Findings']}
            rows={palpationRegions
              .filter(([key]) => data.palpation[key]?.score || data.palpation[key]?.findings.trim())
              .map(([key, label]) => [label, data.palpation[key]!.score, data.palpation[key]!.findings])}
          />
        </ReportSection>

        <ReportSection number={5} title="Joint range of motion">
          <Table head={['Joint / region', 'Left', 'Right', 'Note']} rows={sidesRows(romJoints, data.rom)} />
        </ReportSection>

        <ReportSection number={6} title="Gait and movement analysis">
          {gaitGroups.map((group) => (
            <div key={group.key} className="space-y-2">
              <h3 className="text-sm font-bold text-slate-700">{group.title}</h3>
              <Table head={['Item', 'Finding', 'Note']} rows={choiceRows(group.items, data.gait[group.key] ?? {})} />
            </div>
          ))}
          <h3 className="text-sm font-bold text-slate-700">Lameness assessment (AAEP 0–5)</h3>
          <Table head={['Condition', 'Grade', 'Note']} rows={choiceRows(lamenessItems, data.lameness)} />
        </ReportSection>

        <ReportSection number={7} title="Flexibility and functional testing">
          <Table
            head={['Test', 'Result', 'Note']}
            rows={flexibilityTests
              .filter(([key]) => {
                const row = data.flexibility[key]
                return row && (row.value || row.left || row.right || row.note.trim())
              })
              .map(([key, label, sides]) => {
                const row = data.flexibility[key]!
                const result = sides
                  ? [row.left && `L: ${row.left}`, row.right && `R: ${row.right}`].filter(Boolean).join(' · ')
                  : row.value
                return [label, result, row.note]
              })}
          />
        </ReportSection>

        <ReportSection number={8} title="Neurological and coordination screening">
          {hasNeuroAbnormality(data) && (
            <p className="rounded border border-red-200 bg-red-50 p-2 text-sm font-semibold text-red-800">
              Neurological abnormality found: further veterinary investigation is required before
              routine rehabilitation.
            </p>
          )}
          <Table head={['Item', 'Finding', 'Note']} rows={choiceRows(neuroItems, data.neuro)} />
        </ReportSection>

        <ReportSection number={9} title="Rehabilitation-specific assessment">
          <Table
            head={['Parameter', 'Score (0–5)']}
            rows={rehabParameters
              .filter(([key]) => data.scores[key])
              .map(([key, label]) => [label, data.scores[key]!])}
          />
          {scores && (
            <p className="text-sm font-semibold text-slate-800">
              Total {scores.total} / {scores.max} · average {scores.average.toFixed(1)}
            </p>
          )}
        </ReportSection>

        <ReportSection number={10} title="Baseline photographic and video records">
          <Bullets
            items={mediaViews
              .filter(([key]) => data.media[key]?.done)
              .map(([, label]) => `${label} ✓`)}
          />
          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map(([key, label]) => (
                <figure key={key} className="break-inside-avoid">
                  <img
                    src={data.media[key]!.attachmentUrl!}
                    alt={label}
                    className="aspect-[4/3] w-full rounded object-cover ring-1 ring-slate-200"
                  />
                  <figcaption className="mt-1 text-center text-xs text-slate-600">{label}</figcaption>
                </figure>
              ))}
            </div>
          )}
          {videos.length > 0 && (
            <ul className="space-y-1 text-sm">
              {videos.map(([key, label]) => (
                <li key={key}>
                  <span className="font-semibold text-slate-700">{label}: </span>
                  <a href={data.media[key]!.link} className="break-all text-teal-700 underline">
                    {data.media[key]!.link}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </ReportSection>

        <ReportSection number={11} title="Clinical assessment and findings">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-700">Primary abnormalities</h3>
              <Bullets items={filled(data.findings.primary)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-700">Secondary abnormalities</h3>
              <Bullets items={filled(data.findings.secondary)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-700">Muscle groups requiring attention</h3>
              <Bullets items={musclesNeedingAttention(data)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-700">Areas of pain or restricted mobility</h3>
              <Bullets items={painOrRestrictedAreas(data)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-700">Functional limitations</h3>
              <Bullets items={functionalLimitations(data)} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-700">Diagnostic recommendations</h3>
              {data.findings.diagnosticRecommendations.trim() ? (
                <p className="whitespace-pre-line text-sm text-slate-800">
                  {data.findings.diagnosticRecommendations}
                </p>
              ) : (
                <Empty />
              )}
            </div>
          </div>
        </ReportSection>

        <ReportSection number={12} title="Rehabilitation plan">
          <h3 className="text-sm font-bold text-slate-700">Primary goals</h3>
          <Bullets items={filled(plan.goals)} />
          <h3 className="text-sm font-bold text-slate-700">Recommended interventions</h3>
          <Table
            head={['Intervention', 'Duration and frequency']}
            rows={interventions.map((item) => [interventionName(item), describeIntervention(item)])}
          />
          <Pairs
            items={[
              ['Exercise restrictions', plan.restrictions.trim()],
              ['Start date', plan.startDate ? formatDay(plan.startDate) : ''],
              [
                'Expected rehabilitation period',
                `${plan.periodValue} ${plan.periodUnit === 'MONTHS' ? 'months' : 'weeks'}`,
              ],
              [
                'Re-evaluation',
                plan.reEvaluation === 'NONE'
                  ? 'None planned'
                  : plan.reEvaluation === 'ONCE'
                    ? `Once, after ${plan.reEvaluationWeeks} weeks`
                    : `Every ${plan.reEvaluationWeeks} weeks`,
              ],
            ]}
          />
          {sessions.length > 0 && (
            <>
              <h3 className="text-sm font-bold text-slate-700">Scheduled sessions ({sessions.length})</h3>
              <ol className="columns-1 gap-6 text-sm sm:columns-2">
                {sessions.map((session) => (
                  <li key={session.id} className="break-inside-avoid py-0.5">
                    <span className="font-semibold text-slate-800">
                      {session.title.replace(/^Rehabilitation: /, '')}
                    </span>{' '}
                    <span className="text-slate-600">{formatDateTime(session.startsAt)}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </ReportSection>

        <ReportSection number={13} title="Veterinary conclusion">
          <ul className="space-y-1 text-sm">
            {conclusionOptions.map((option) => {
              const chosen = data.conclusion.status === option.value
              return (
                <li key={option.value} className={chosen ? 'font-bold text-slate-900' : 'text-slate-400'}>
                  {chosen ? '☑' : '☐'} {option.label}
                </li>
              )
            })}
          </ul>
          {data.conclusion.comments.trim() && (
            <div>
              <h3 className="text-sm font-bold text-slate-700">Veterinarian’s comments</h3>
              <p className="whitespace-pre-line text-sm text-slate-800">{data.conclusion.comments}</p>
            </div>
          )}
          <div className="grid gap-8 pt-10 sm:grid-cols-2">
            <div className="border-t border-slate-400 pt-1 text-sm text-slate-600">
              {evaluation.vetName || 'Veterinarian'} – signature
            </div>
            <div className="border-t border-slate-400 pt-1 text-sm text-slate-600">Date</div>
          </div>
          {data.conclusion.status && (
            <p className="sr-only">Conclusion: {conclusionLabel(data.conclusion.status)}</p>
          )}
        </ReportSection>
      </article>
    </div>
  )
}
