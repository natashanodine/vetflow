import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  createMedication,
  createOwnerWithPatient,
  createPatient,
  getMedications,
  getPatientById,
} from '../../api/clinic'
import {
  bookSeries,
  createEvaluation,
  getEvaluation,
  previewSeries,
  updateEvaluation,
  type EvaluationStatus,
  type PlannedSeriesAppointment,
} from '../../api/evaluations'
import { getVets } from '../../api/identity'
import { getScheduleRules } from '../../api/schedule'
import { useAuth, useCan } from '../../auth/hooks'
import PatientPicker from '../../components/evaluation/PatientPicker'
import { newPatientProblem, type PatientChoice } from '../../lib/evaluationPatient'
import { Field, Section, inputStyles } from '../../components/evaluation/fields'
import {
  FindingsSection,
  FlexibilitySection,
  GaitSection,
  HistorySection,
  InfoFields,
  MediaSection,
  NeuroSection,
  PalpationSection,
  PlanFields,
  PostureSection,
  RomSection,
  ScoresSection,
  type Edit,
} from '../../components/evaluation/sections'
import { formatAge } from '../../lib/age'
import { todayKey } from '../../lib/clinicCalendar'
import {
  emptyRehabData,
  planRehabSessions,
  spreadDays,
  withDefaults,
  type RehabData,
} from '../../lib/rehabEvaluation'
import type { CreateOwnerInput, CreatePatientInput, Patient, Vet } from '../../types/clinic'

const MAX_SESSIONS = 200

const sexLabel = (sex: string) =>
  sex === 'FEMALE' ? 'Female' : sex === 'MALE' ? 'Male' : 'Unknown'

/** Drops empty optional fields so the API doesn't reject them. */
function compact<T extends object>(input: T): T {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== '' && value !== undefined),
  ) as T
}

function snapshotOf(patient: Patient): NonNullable<RehabData['patientSnapshot']> {
  return {
    name: patient.name,
    owner: `${patient.owner.firstName} ${patient.owner.lastName}`,
    farm: patient.owner.farm ?? '',
    breed: patient.breed ?? '',
    age: patient.dateOfBirth ? formatAge(patient.dateOfBirth) : '',
    sex: sexLabel(patient.sex),
    color: patient.color ?? '',
  }
}

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
const formatTime = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

export default function EvaluationFormPage() {
  const { evaluationId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const canEdit = useCan('editRecords')
  const user = session?.user
  const userId = user?.id

  const [isLoading, setIsLoading] = useState(Boolean(evaluationId))
  const [loadError, setLoadError] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(evaluationId ?? null)
  const [status, setStatus] = useState<EvaluationStatus>('DRAFT')
  const [seriesId, setSeriesId] = useState<string | null>(null)
  const [choice, setChoice] = useState<PatientChoice>({
    mode: 'EXISTING',
    patientId: searchParams.get('patientId') ?? '',
  })
  const [loadedPatient, setPatient] = useState<Patient | null>(null)
  const [data, setData] = useState<RehabData>(() => emptyRehabData(todayKey()))
  const [examinedOn, setExaminedOn] = useState(todayKey())
  const [vets, setVets] = useState<Vet[]>([])
  const [vetId, setVetId] = useState(user?.isVeterinarian ? user.id : '')

  const [isSaving, setIsSaving] = useState(false)
  const [createPdf, setCreatePdf] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(() => {
    const text = (location.state as { message?: string } | null)?.message
    return text ? { kind: 'ok', text } : null
  })

  const [shownPreview, setPreview] = useState<{
    key: string
    appointments: PlannedSeriesAppointment[]
  } | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [isBooking, setIsBooking] = useState(false)

  const edit: Edit = (change) => {
    setData((previous) => {
      const next = structuredClone(previous)
      change(next)
      return next
    })
  }

  const disabled = !canEdit
  const patientId = choice.mode === 'EXISTING' && choice.patientId ? choice.patientId : null
  const patient = loadedPatient?.id === patientId ? loadedPatient : null

  // The saved evaluation.
  useEffect(() => {
    if (!evaluationId) return
    let active = true
    getEvaluation(evaluationId)
      .then((evaluation) => {
        if (!active) return
        setData(withDefaults(evaluation.data, todayKey()))
        setChoice({ mode: 'EXISTING', patientId: evaluation.patientId })
        setExaminedOn(evaluation.examinedOn)
        setVetId(evaluation.vetId ?? '')
        setStatus(evaluation.status)
        setSeriesId(evaluation.seriesId)
        setSavedId(evaluation.id)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load the evaluation')
      })
      .finally(() => active && setIsLoading(false))
    return () => {
      active = false
    }
  }, [evaluationId])

  useEffect(() => {
    getVets()
      .then((loaded) => {
        setVets(loaded)
        // A new evaluation is signed by whoever fills it in, if they are on the vet list.
        if (!evaluationId && userId && loaded.some((vet) => vet.id === userId)) {
          setVetId((current) => current || userId)
        }
      })
      .catch(() => setVets([]))
    if (evaluationId) return
    // New evaluations: spread the default interventions over the clinic's open days.
    getScheduleRules()
      .then((rules) => {
        const open = rules.days.filter((day) => day.open).map((day) => day.weekday)
        if (open.length === 0) return
        setData((previous) => {
          const next = structuredClone(previous)
          for (const item of next.plan.interventions) {
            if (item.frequency !== 'BIWEEKLY') {
              item.days = spreadDays(Number(item.frequency) || 0, open)
            }
          }
          return next
        })
      })
      .catch(() => undefined)
  }, [evaluationId, userId])

  // The chosen patient: their details and (for a new evaluation) current medications.
  useEffect(() => {
    if (!patientId) return
    let active = true
    getPatientById(patientId)
      .then((loaded) => {
        if (!active) return
        setPatient(loaded)
        // Keep the snapshot of a completed evaluation as it was.
        if (status === 'DRAFT') setData((d) => ({ ...d, patientSnapshot: snapshotOf(loaded) }))
      })
      .catch(() => active && setPatient(null))
    if (!evaluationId) {
      getMedications(patientId)
        .then((medications) => {
          if (!active) return
          setData((d) => ({
            ...d,
            history: {
              ...d.history,
              medications: [
                ...medications
                  .filter((medication) => medication.isActive)
                  .map((medication) => ({
                    name: medication.name,
                    dose: medication.dose ?? '',
                    frequency: medication.frequency ?? '',
                    medicationId: medication.id,
                  })),
                ...d.history.medications.filter((medication) => medication.medicationId === null),
              ],
            },
          }))
        })
        .catch(() => undefined)
    }
    return () => {
      active = false
    }
  }, [patientId, evaluationId, status])

  /** Creates the patient if it's new, and returns its id. */
  async function ensurePatient(): Promise<string> {
    if (choice.mode === 'EXISTING') return choice.patientId
    const patientInput = compact<CreatePatientInput>({
      ...choice.patient,
      name: choice.patient.name.trim(),
    })
    const created =
      choice.owner.mode === 'EXISTING'
        ? await createPatient(choice.owner.ownerId, patientInput)
        : await createOwnerWithPatient(compact<CreateOwnerInput>(choice.owner.input), patientInput)
    setChoice({ mode: 'EXISTING', patientId: created.id })
    setPatient(created)
    return created.id
  }

  /** Saves new medications to the patient; returns the data with their ids. */
  async function saveNewMedications(forPatient: string, current: RehabData): Promise<RehabData> {
    const next = structuredClone(current)
    for (const medication of next.history.medications) {
      if (medication.medicationId || !medication.name.trim()) continue
      const created = await createMedication(forPatient, {
        name: medication.name.trim(),
        dose: medication.dose.trim() || null,
        frequency: medication.frequency.trim() || null,
        startDate: examinedOn,
      })
      medication.medicationId = created.id
    }
    next.history.medications = next.history.medications.filter((m) => m.name.trim())
    return next
  }

  /** Saves the evaluation; a new one then moves to its own address unless `stay`. */
  async function save(nextStatus: EvaluationStatus, { stay = false } = {}) {
    const problem = newPatientProblem(choice)
    if (problem) {
      setMessage({ kind: 'error', text: problem })
      document.getElementById('patient-section')?.scrollIntoView({ behavior: 'smooth' })
      return null
    }
    setIsSaving(true)
    setMessage(null)
    try {
      const forPatient = await ensurePatient()
      let toSave = await saveNewMedications(forPatient, data)
      if (!toSave.patientSnapshot || status === 'DRAFT') {
        const loaded = patient?.id === forPatient ? patient : await getPatientById(forPatient)
        toSave = { ...toSave, patientSnapshot: snapshotOf(loaded) }
      }
      setData(toSave)
      const vet = vets.find((item) => item.id === vetId)
      const input = {
        status: nextStatus,
        examinedOn,
        vetId: vet?.id ?? null,
        vetName: vet?.name ?? null,
        data: toSave,
      }
      const saved = savedId
        ? await updateEvaluation(savedId, input)
        : await createEvaluation(forPatient, input)
      const text = nextStatus === 'COMPLETED' ? 'Evaluation completed and saved.' : 'Draft saved.'
      setStatus(saved.status)
      setSeriesId(saved.seriesId)
      setSavedId(saved.id)
      if (!savedId && !stay) {
        navigate(`/app/evaluations/${saved.id}`, { replace: true, state: { message: text } })
      }
      setMessage({ kind: 'ok', text })
      return { evaluationId: saved.id, patientId: forPatient, isNew: !savedId }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to save' })
      return null
    } finally {
      setIsSaving(false)
    }
  }

  /** Saves, then opens the PDF report when "Create PDF" is ticked. */
  async function saveFromBar(nextStatus: EvaluationStatus) {
    const saved = await save(nextStatus, { stay: createPdf })
    if (saved && createPdf) {
      navigate(`/app/evaluations/${saved.evaluationId}/report`, { state: { print: true } })
    }
  }

  const sessions = planRehabSessions(data.plan)
  // The dates shown stay valid until the plan changes.
  const planKey = JSON.stringify([sessions, data.plan.startTime])
  const preview = shownPreview?.key === planKey ? shownPreview.appointments : null

  function seriesInput() {
    const first = sessions[0]!
    return {
      name: 'Rehabilitation',
      startsAt: new Date(`${first.date}T${data.plan.startTime || '09:00'}:00`).toISOString(),
      steps: sessions.map((session) => ({
        name: session.name,
        description: session.description,
        dayOffset: session.dayOffset,
        durationMinutes: session.durationMinutes,
      })),
      details: data.plan.restrictions.trim()
        ? `Restrictions: ${data.plan.restrictions.trim()}`
        : 'Rehabilitation plan from the baseline evaluation',
    }
  }

  async function showPreview() {
    if (sessions.length === 0) {
      setPreviewError('Add at least one intervention with days, a start date and a period.')
      return
    }
    if (sessions.length > MAX_SESSIONS) {
      setPreviewError(`That is ${sessions.length} sessions; the most that can be booked at once is ${MAX_SESSIONS}.`)
      return
    }
    setIsPreviewing(true)
    setPreviewError(null)
    try {
      const result = await previewSeries(seriesInput())
      setPreview({ key: planKey, appointments: result.appointments })
    } catch (error) {
      setPreview(null)
      setPreviewError(error instanceof Error ? error.message : 'Unable to work out the dates')
    } finally {
      setIsPreviewing(false)
    }
  }

  async function bookSessions() {
    setIsBooking(true)
    setPreviewError(null)
    try {
      const saved = await save(status, { stay: true })
      if (!saved) return
      const booked = await bookSeries({ ...seriesInput(), patientId: saved.patientId })
      await updateEvaluation(saved.evaluationId, { seriesId: booked.seriesId })
      const text = `${booked.appointments.length} rehabilitation sessions were added to the agenda.`
      if (saved.isNew) {
        navigate(`/app/evaluations/${saved.evaluationId}`, { replace: true, state: { message: text } })
        return
      }
      setSeriesId(booked.seriesId)
      setPreview(null)
      setMessage({ kind: 'ok', text })
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Unable to book the sessions')
    } finally {
      setIsBooking(false)
    }
  }

  if (isLoading) return <p className="text-slate-500">Loading evaluation…</p>
  if (loadError) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          {loadError}
        </p>
        <Link to="/app/treatments" className="font-semibold text-teal-700 hover:underline">
          ← Treatment plans
        </Link>
      </div>
    )
  }

  const snapshot = data.patientSnapshot
  const sectionProps = { data, edit, disabled }

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to={patientId ? `/app/patients/${patientId}` : '/app/treatments'}
            className="text-sm font-semibold text-teal-700 hover:underline"
          >
            ← {patientId && patient ? patient.name : 'Treatment plans'}
          </Link>
          <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-teal-700">
            Evaluations
          </p>
          <h1 className="text-3xl font-bold text-slate-950">Rehabilitation baseline examination</h1>
          <p className="mt-1 text-slate-600">
            {status === 'COMPLETED' ? 'Completed' : 'Draft'}
            {!canEdit && ' · view only'}
          </p>
        </div>
        {savedId && (
          <Link
            to={`/app/evaluations/${savedId}/report`}
            className="rounded-lg border border-teal-600 px-4 py-2 font-semibold text-teal-700 hover:bg-teal-50"
          >
            PDF report
          </Link>
        )}
      </div>

      <nav aria-label="Sections" className="flex flex-wrap gap-1.5 text-xs">
        {Array.from({ length: 12 }, (_, index) => (
          <a
            key={index}
            href={`#section-${index + 1}`}
            onClick={() => {
              const element = document.getElementById(`section-${index + 1}`)
              if (element instanceof HTMLDetailsElement) element.open = true
            }}
            className="rounded-full bg-white px-2.5 py-1 font-semibold text-slate-600 ring-1 ring-slate-200 hover:text-teal-700"
          >
            {index + 1}
          </a>
        ))}
      </nav>

      <div id="patient-section">
        <Section id="section-1" number={1} title="Patient information" defaultOpen>
          {savedId ? (
            snapshot && (
              <dl className="grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
                {(
                  [
                    ['Horse', snapshot.name],
                    ['Owner', snapshot.owner],
                    ['Hacienda / Finca', snapshot.farm],
                    ['Breed', snapshot.breed],
                    ['Age', snapshot.age],
                    ['Sex', snapshot.sex],
                    ['Color', snapshot.color],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                    <dd className="font-semibold text-slate-900">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            )
          ) : (
            <PatientPicker value={choice} onChange={setChoice} />
          )}
          {!savedId && patient && (
            <p className="text-sm text-slate-600">
              {patient.breed || 'Breed not set'} · {sexLabel(patient.sex)} ·{' '}
              {patient.dateOfBirth ? formatAge(patient.dateOfBirth) : 'age unknown'} ·{' '}
              {patient.color || 'color not set'} · Owner {patient.owner.firstName}{' '}
              {patient.owner.lastName}
              {patient.owner.farm ? ` (${patient.owner.farm})` : ''}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Date of examination">
              <input
                type="date"
                aria-label="Date of examination"
                value={examinedOn}
                onChange={(event) => setExaminedOn(event.target.value)}
                disabled={disabled}
                className={inputStyles}
              />
            </Field>
            <Field label="Veterinarian">
              <select
                aria-label="Veterinarian"
                value={vetId}
                onChange={(event) => setVetId(event.target.value)}
                disabled={disabled}
                className={inputStyles}
              >
                <option value="">—</option>
                {vets.map((vet) => (
                  <option key={vet.id} value={vet.id}>
                    {vet.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <InfoFields {...sectionProps} />
        </Section>
      </div>

      <HistorySection {...sectionProps} />
      <PostureSection {...sectionProps} />
      <PalpationSection {...sectionProps} />
      <RomSection {...sectionProps} />
      <GaitSection {...sectionProps} />
      <FlexibilitySection {...sectionProps} />
      <NeuroSection {...sectionProps} />
      <ScoresSection {...sectionProps} />
      <MediaSection {...sectionProps} patientId={patientId} />
      <FindingsSection {...sectionProps} />

      <Section
        id="section-12"
        number={12}
        title="Rehabilitation plan"
        hint="The sessions are added to the agenda when you book them."
      >
        <PlanFields {...sectionProps} />

        <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">Sessions in the agenda</h3>
              <p className="text-sm text-slate-600">
                {sessions.length === 0
                  ? 'Choose interventions and how often to see the sessions.'
                  : `${sessions.length} visit${sessions.length === 1 ? '' : 's'}: on each day the interventions due are done in one session.`}
              </p>
            </div>
            {canEdit && !seriesId && (
              <button
                type="button"
                onClick={() => void showPreview()}
                disabled={isPreviewing || sessions.length === 0}
                className="rounded-lg border border-teal-600 bg-white px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
              >
                {isPreviewing ? 'Working out dates…' : preview ? 'Refresh dates' : 'Show the dates'}
              </button>
            )}
          </div>

          {seriesId ? (
            <p className="rounded-lg bg-white p-3 text-sm text-teal-900 ring-1 ring-teal-100">
              ✓ The rehabilitation sessions are booked. See them in the patient’s{' '}
              {patientId ? (
                <Link to={`/app/patients/${patientId}`} className="font-semibold underline">
                  Treatments
                </Link>
              ) : (
                'Treatments'
              )}{' '}
              and in the agenda.
            </p>
          ) : null}

          {previewError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {previewError}
            </p>
          )}

          {preview && !seriesId && (
            <>
              <ol className="max-h-96 divide-y divide-teal-100 overflow-y-auto rounded-lg bg-white px-3 ring-1 ring-teal-100">
                {preview.map((item) => (
                  <li key={item.stepNumber} className="flex flex-wrap gap-x-3 gap-y-0.5 py-2 text-sm">
                    <span className="min-w-44 font-semibold text-slate-800">{item.name}</span>
                    <span className="text-slate-700">
                      {formatDate(item.startsAt)} · {formatTime(item.startsAt)} ·{' '}
                      {item.durationMinutes} min
                    </span>
                    {item.description && (
                      <span className="basis-full text-xs text-slate-500">{item.description}</span>
                    )}
                    {item.movedBecause && (
                      <span className="basis-full text-xs text-amber-700">
                        Moved from {formatDate(item.plannedFor)}
                        {item.movedBecause === 'clash'
                          ? `, ${formatTime(item.plannedFor)} (that time is taken)`
                          : ' (clinic closed)'}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              <button
                type="button"
                onClick={() => void bookSessions()}
                disabled={isBooking || isSaving}
                className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {isBooking ? 'Booking…' : `Book ${preview.length} sessions in the agenda`}
              </button>
            </>
          )}
        </div>
      </Section>

      {canEdit && (
        <div className="sticky bottom-0 z-10 -mx-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-white/95 px-6 py-3 backdrop-blur">
          {message && (
            <p
              role={message.kind === 'error' ? 'alert' : 'status'}
              className={`mr-auto text-sm font-medium ${message.kind === 'error' ? 'text-red-700' : 'text-teal-800'}`}
            >
              {message.text}
            </p>
          )}
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={createPdf}
              onChange={(event) => setCreatePdf(event.target.checked)}
              className="h-4 w-4 accent-teal-600"
            />
            Create PDF
          </label>
          <button
            type="button"
            onClick={() => void saveFromBar('DRAFT')}
            disabled={isSaving}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {status === 'COMPLETED' ? 'Reopen as draft' : 'Save draft'}
          </button>
          <button
            type="button"
            onClick={() => void saveFromBar('COMPLETED')}
            disabled={isSaving}
            className="rounded-lg bg-teal-600 px-4 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : status === 'COMPLETED' ? 'Save' : 'Complete evaluation'}
          </button>
        </div>
      )}
    </div>
  )
}
