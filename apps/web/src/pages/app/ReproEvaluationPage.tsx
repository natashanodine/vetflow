import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { createOwnerWithPatient, createPatient, getPatientById, getPatients } from '../../api/clinic'
import {
  createEvaluation,
  getEvaluation,
  updateEvaluation,
  type EvaluationStatus,
} from '../../api/evaluations'
import { getVets } from '../../api/identity'
import { useAuth, useCan } from '../../auth/hooks'
import PatientPicker from '../../components/evaluation/PatientPicker'
import { Field, Section, Select, Text, TextArea, inputStyles } from '../../components/evaluation/fields'
import { todayKey } from '../../lib/clinicCalendar'
import { newPatientProblem, type PatientChoice } from '../../lib/evaluationPatient'
import {
  embryoGradeOptions,
  embryoStageOptions,
  emptyEmbryoData,
  emptySemenData,
  evaluationKindLabels,
  extenderOptions,
  flushSolutionOptions,
  newEmbryo,
  newInseminatedMare,
  semenTypeOptions,
  withEmpty,
  type EmbryoData,
  type HorseRef,
  type Labeled,
  type PatientSnapshot,
  type SemenData,
} from '../../lib/reproEvaluations'
import type { CreateOwnerInput, CreatePatientInput, Patient, Vet } from '../../types/clinic'

type Kind = 'SEMEN' | 'EMBRYO'
type Data = SemenData | EmbryoData

const english = (options: Labeled[]) => options.map((option) => ({ value: option.value, label: option.en }))

function compact<T extends object>(input: T): T {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== '' && value !== undefined),
  ) as T
}

function snapshotOf(patient: Patient): PatientSnapshot {
  return {
    name: patient.name,
    owner: `${patient.owner.firstName} ${patient.owner.lastName}`,
    farm: patient.owner.farm ?? '',
  }
}

const emptyData = (kind: Kind): Data => (kind === 'SEMEN' ? emptySemenData() : emptyEmbryoData(todayKey()))

/** A number box with a unit after it. */
function NumberField({
  label,
  unit,
  value,
  onChange,
  disabled,
  max,
  step = 'any',
}: {
  label: string
  unit: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  max?: number
  step?: string
}) {
  return (
    <Field label={label}>
      <span className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={max}
          step={step}
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className={inputStyles}
        />
        <span className="shrink-0 text-sm text-slate-500">{unit}</span>
      </span>
    </Field>
  )
}

/** Pick a clinic patient, or type the name of a horse that isn't one. */
function HorsePicker({
  label,
  value,
  patients,
  onChange,
  disabled,
}: {
  label: string
  value: HorseRef
  patients: Patient[]
  onChange: (value: HorseRef) => void
  disabled?: boolean
}) {
  const typed = value.patientId === null && value.name !== ''
  const [typing, setTyping] = useState(typed)
  return (
    <span className="grid gap-2 sm:grid-cols-2">
      <select
        aria-label={label}
        value={value.patientId ?? (typing ? '__other' : '')}
        onChange={(event) => {
          const id = event.target.value
          if (id === '__other') {
            setTyping(true)
            onChange({ patientId: null, name: '' })
          } else {
            setTyping(false)
            onChange({ patientId: id || null, name: patients.find((p) => p.id === id)?.name ?? '' })
          }
        }}
        disabled={disabled}
        className={inputStyles}
      >
        <option value="">—</option>
        {patients.map((patient) => (
          <option key={patient.id} value={patient.id}>
            {patient.name} · {patient.owner.firstName} {patient.owner.lastName}
          </option>
        ))}
        <option value="__other">Other (not a patient)…</option>
      </select>
      {typing && (
        <Text
          label={`${label} name`}
          value={value.name}
          placeholder="Name"
          onChange={(name) => onChange({ patientId: null, name })}
          disabled={disabled}
        />
      )}
    </span>
  )
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
}

// ---------- Semen ----------

function SemenFields({
  data,
  edit,
  patients,
  disabled,
}: {
  data: SemenData
  edit: (change: (draft: SemenData) => void) => void
  patients: Patient[]
  disabled: boolean
}) {
  const mares = patients.filter((patient) => patient.sex !== 'MALE')
  return (
    <>
      <Section id="section-2" number={2} title="Semen" defaultOpen>
        <Grid>
          <NumberField
            label="Number of doses"
            unit="doses"
            step="1"
            value={data.doses}
            onChange={(value) => edit((d) => void (d.doses = value))}
            disabled={disabled}
          />
          <NumberField
            label="Volume per dose"
            unit="ml"
            value={data.volumePerDoseMl}
            onChange={(value) => edit((d) => void (d.volumePerDoseMl = value))}
            disabled={disabled}
          />
          <Field label="Concentration">
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step="any"
                aria-label="Concentration"
                value={data.concentrationUnknown ? '' : data.concentration}
                onChange={(event) => edit((d) => void (d.concentration = event.target.value))}
                disabled={disabled || data.concentrationUnknown}
                className={inputStyles}
              />
              <span className="shrink-0 text-sm text-slate-500">million/ml</span>
            </span>
            <label className="mt-1 flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={data.concentrationUnknown}
                onChange={(event) => edit((d) => void (d.concentrationUnknown = event.target.checked))}
                disabled={disabled}
                className="h-4 w-4 accent-teal-600"
              />
              Unknown
            </label>
          </Field>
          <NumberField
            label="Total motility"
            unit="%"
            max={100}
            value={data.totalMotility}
            onChange={(value) => edit((d) => void (d.totalMotility = value))}
            disabled={disabled}
          />
          <NumberField
            label="Progressive motility"
            unit="%"
            max={100}
            value={data.progressiveMotility}
            onChange={(value) => edit((d) => void (d.progressiveMotility = value))}
            disabled={disabled}
          />
          <Field label="Extender">
            <Select
              label="Extender"
              value={data.extender}
              options={english(extenderOptions)}
              onChange={(value) => edit((d) => void (d.extender = value))}
              disabled={disabled}
            />
          </Field>
          {data.extender === 'OTHER' && (
            <Field label="Which extender">
              <Text
                label="Which extender"
                value={data.extenderOther}
                onChange={(value) => edit((d) => void (d.extenderOther = value))}
                disabled={disabled}
              />
            </Field>
          )}
          <Field label="Semen type">
            <Select
              label="Semen type"
              value={data.semenType}
              options={english(semenTypeOptions)}
              onChange={(value) => edit((d) => void (d.semenType = value))}
              disabled={disabled}
            />
          </Field>
          <NumberField
            label="Time since collection"
            unit="hours"
            value={data.hoursSinceCollection}
            onChange={(value) => edit((d) => void (d.hoursSinceCollection = value))}
            disabled={disabled}
          />
          <NumberField
            label="Post-shipping motility"
            unit="%"
            max={100}
            value={data.postShippingMotility}
            onChange={(value) => edit((d) => void (d.postShippingMotility = value))}
            disabled={disabled}
          />
        </Grid>
      </Section>

      <Section id="section-3" number={3} title="Mares assigned" defaultOpen>
        {data.mares.length === 0 && <p className="text-sm text-slate-500">No mares yet.</p>}
        {data.mares.map((mare, index) => (
          <div key={index} className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <HorsePicker
                  label={`Mare ${index + 1}`}
                  value={mare}
                  patients={mares}
                  onChange={(horse) =>
                    edit((d) => {
                      d.mares[index] = { ...d.mares[index]!, ...horse }
                    })
                  }
                  disabled={disabled}
                />
              </div>
              <button
                type="button"
                aria-label={`Remove mare ${index + 1}`}
                onClick={() => edit((d) => void d.mares.splice(index, 1))}
                disabled={disabled}
                className="rounded-lg px-2 py-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
              >
                ✕
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-[10rem_8rem_1fr]">
              <input
                type="date"
                aria-label={`Mare ${index + 1} insemination date`}
                value={mare.date}
                onChange={(event) => edit((d) => void (d.mares[index]!.date = event.target.value))}
                disabled={disabled}
                className={inputStyles}
              />
              <input
                type="time"
                aria-label={`Mare ${index + 1} insemination time`}
                value={mare.time}
                onChange={(event) => edit((d) => void (d.mares[index]!.time = event.target.value))}
                disabled={disabled}
                className={inputStyles}
              />
              <Text
                label={`Mare ${index + 1} note`}
                value={mare.note}
                placeholder="Note"
                onChange={(note) => edit((d) => void (d.mares[index]!.note = note))}
                disabled={disabled}
              />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => edit((d) => void d.mares.push(newInseminatedMare(todayKey())))}
          disabled={disabled}
          className="text-sm font-semibold text-teal-700 hover:underline"
        >
          + Add mare
        </button>
      </Section>

      <Section id="section-4" number={4} title="Notes" defaultOpen>
        <TextArea
          label="Notes"
          value={data.notes}
          rows={4}
          onChange={(value) => edit((d) => void (d.notes = value))}
          disabled={disabled}
        />
      </Section>
    </>
  )
}

// ---------- Embryo ----------

function EmbryoFields({
  data,
  edit,
  disabled,
}: {
  data: EmbryoData
  edit: (change: (draft: EmbryoData) => void) => void
  disabled: boolean
}) {
  return (
    <>
      <Section id="section-2" number={2} title="Flush" defaultOpen>
        <Grid>
          <Field label="Flush date">
            <input
              type="date"
              aria-label="Flush date"
              value={data.flushDate}
              onChange={(event) => edit((d) => void (d.flushDate = event.target.value))}
              disabled={disabled}
              className={inputStyles}
            />
          </Field>
          <Field label="Days post ovulation">
            <Text
              label="Days post ovulation"
              value={data.daysPostOvulation}
              placeholder="e.g. 8 or 8–9"
              onChange={(value) => edit((d) => void (d.daysPostOvulation = value))}
              disabled={disabled}
            />
          </Field>
          <Field label="Solution">
            <Select
              label="Solution"
              value={data.solution}
              options={english(flushSolutionOptions)}
              onChange={(value) => edit((d) => void (d.solution = value))}
              disabled={disabled}
            />
          </Field>
          {data.solution === 'OTHER' && (
            <Field label="Which solution">
              <Text
                label="Which solution"
                value={data.solutionOther}
                onChange={(value) => edit((d) => void (d.solutionOther = value))}
                disabled={disabled}
              />
            </Field>
          )}
          <Field label="Sulft. type">
            <Text
              label="Sulft. type"
              value={data.sulftType}
              onChange={(value) => edit((d) => void (d.sulftType = value))}
              disabled={disabled}
            />
          </Field>
          <NumberField
            label="Volume infused"
            unit="L"
            value={data.volumeInfused}
            onChange={(value) => edit((d) => void (d.volumeInfused = value))}
            disabled={disabled}
          />
          <NumberField
            label="Volume recovered"
            unit="L"
            value={data.volumeRecovered}
            onChange={(value) => edit((d) => void (d.volumeRecovered = value))}
            disabled={disabled}
          />
          <NumberField
            label="Number of flushes"
            unit="flushes"
            step="1"
            value={data.flushCount}
            onChange={(value) => edit((d) => void (d.flushCount = value))}
            disabled={disabled}
          />
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold text-slate-700">Embryo recovered</legend>
            <div className="flex gap-4 pt-1">
              {(
                [
                  ['YES', 'Yes'],
                  ['NO', 'No'],
                ] as const
              ).map(([value, text]) => (
                <label key={value} className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="embryoFound"
                    checked={data.embryoFound === value}
                    onChange={() => edit((d) => void (d.embryoFound = value))}
                    disabled={disabled}
                    className="h-4 w-4 accent-teal-600"
                  />
                  {text}
                </label>
              ))}
            </div>
          </fieldset>
        </Grid>
      </Section>

      {data.embryoFound === 'YES' && (
        <Section id="section-3" number={3} title="Embryo" defaultOpen>
          {data.embryos.map((embryo, index) => (
            <div key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-800">
                  {data.embryos.length > 1 ? `Embryo ${index + 1}` : 'Embryo'}
                </p>
                {data.embryos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => edit((d) => void d.embryos.splice(index, 1))}
                    disabled={disabled}
                    className="text-sm font-semibold text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <Grid>
                <Field label="Growth stage">
                  <Select
                    label={`Embryo ${index + 1} growth stage`}
                    value={embryo.stage}
                    options={english(embryoStageOptions)}
                    onChange={(value) => edit((d) => void (d.embryos[index]!.stage = value))}
                    disabled={disabled}
                  />
                </Field>
                {embryo.stage === 'OTHER' && (
                  <Field label="Which stage">
                    <Text
                      label={`Embryo ${index + 1} other stage`}
                      value={embryo.stageOther}
                      onChange={(value) => edit((d) => void (d.embryos[index]!.stageOther = value))}
                      disabled={disabled}
                    />
                  </Field>
                )}
                <NumberField
                  label="Size"
                  unit="µm"
                  value={embryo.sizeUm}
                  onChange={(value) => edit((d) => void (d.embryos[index]!.sizeUm = value))}
                  disabled={disabled}
                />
                <Field label="Grade">
                  <Select
                    label={`Embryo ${index + 1} grade`}
                    value={embryo.grade}
                    options={english(embryoGradeOptions)}
                    onChange={(value) => edit((d) => void (d.embryos[index]!.grade = value))}
                    disabled={disabled}
                  />
                </Field>
              </Grid>
            </div>
          ))}
          <button
            type="button"
            onClick={() => edit((d) => void d.embryos.push(newEmbryo()))}
            disabled={disabled}
            className="text-sm font-semibold text-teal-700 hover:underline"
          >
            + Add embryo
          </button>
        </Section>
      )}

      <Section id="section-4" number={data.embryoFound === 'YES' ? 4 : 3} title="Notes" defaultOpen>
        <TextArea
          label="Notes"
          value={data.notes}
          rows={4}
          onChange={(value) => edit((d) => void (d.notes = value))}
          disabled={disabled}
        />
      </Section>
    </>
  )
}

// ---------- The page ----------

export default function ReproEvaluationPage({
  kind,
  evaluationId,
  initialPatientId,
}: {
  kind: Kind
  evaluationId?: string
  initialPatientId?: string
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { session } = useAuth()
  const canEdit = useCan('editRecords')
  const userId = session?.user.id
  const disabled = !canEdit

  const [isLoading, setIsLoading] = useState(Boolean(evaluationId))
  const [loadError, setLoadError] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(evaluationId ?? null)
  const [status, setStatus] = useState<EvaluationStatus>('DRAFT')
  const [choice, setChoice] = useState<PatientChoice>({
    mode: 'EXISTING',
    patientId: initialPatientId ?? '',
  })
  const [data, setData] = useState<Data>(() => emptyData(kind))
  const [examinedOn, setExaminedOn] = useState(todayKey())
  const [vets, setVets] = useState<Vet[]>([])
  const [vetId, setVetId] = useState('')
  const [patients, setPatients] = useState<Patient[]>([])
  const [loadedPatient, setPatient] = useState<Patient | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [createPdf, setCreatePdf] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(() => {
    const text = (location.state as { message?: string } | null)?.message
    return text ? { kind: 'ok', text } : null
  })

  const patientId = choice.mode === 'EXISTING' && choice.patientId ? choice.patientId : null
  const patient = loadedPatient?.id === patientId ? loadedPatient : null
  const labels = evaluationKindLabels[kind]
  const horseWord = kind === 'SEMEN' ? 'Stallion' : 'Mare'

  function edit(change: (draft: never) => void) {
    setData((previous) => {
      const next = structuredClone(previous)
      ;(change as (draft: Data) => void)(next)
      return next
    })
  }

  useEffect(() => {
    if (!evaluationId) return
    let active = true
    getEvaluation(evaluationId)
      .then((evaluation) => {
        if (!active) return
        setData(withEmpty(emptyData(kind), evaluation.data as Partial<Data>) as Data)
        setChoice({ mode: 'EXISTING', patientId: evaluation.patientId })
        setExaminedOn(evaluation.examinedOn)
        setVetId(evaluation.vetId ?? '')
        setStatus(evaluation.status)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load the evaluation')
      })
      .finally(() => active && setIsLoading(false))
    return () => {
      active = false
    }
  }, [evaluationId, kind])

  useEffect(() => {
    getPatients()
      .then((loaded) => setPatients([...loaded].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => setPatients([]))
    getVets()
      .then((loaded) => {
        setVets(loaded)
        if (!evaluationId && userId && loaded.some((vet) => vet.id === userId)) {
          setVetId((current) => current || userId)
        }
      })
      .catch(() => setVets([]))
  }, [evaluationId, userId])

  useEffect(() => {
    if (!patientId) return
    let active = true
    getPatientById(patientId)
      .then((loaded) => {
        if (!active) return
        setPatient(loaded)
        if (status === 'DRAFT') {
          setData((d) => {
            const next = { ...d, patientSnapshot: snapshotOf(loaded) }
            // The stud farm defaults to the owner's hacienda / finca.
            if (kind === 'SEMEN' && !(d as SemenData).farm) (next as SemenData).farm = loaded.owner.farm ?? ''
            return next
          })
        }
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [patientId, status, kind])

  async function ensurePatient(): Promise<Patient> {
    if (choice.mode === 'EXISTING') {
      return patient?.id === choice.patientId ? patient : getPatientById(choice.patientId)
    }
    const input = compact<CreatePatientInput>({ ...choice.patient, name: choice.patient.name.trim() })
    if (kind === 'SEMEN' && input.sex === 'UNKNOWN') input.sex = 'MALE'
    if (kind === 'EMBRYO' && input.sex === 'UNKNOWN') input.sex = 'FEMALE'
    const created =
      choice.owner.mode === 'EXISTING'
        ? await createPatient(choice.owner.ownerId, input)
        : await createOwnerWithPatient(compact<CreateOwnerInput>(choice.owner.input), input)
    setChoice({ mode: 'EXISTING', patientId: created.id })
    setPatient(created)
    return created
  }

  async function save(nextStatus: EvaluationStatus) {
    const problem = newPatientProblem(choice)
    if (problem) {
      setMessage({ kind: 'error', text: problem })
      return
    }
    setIsSaving(true)
    setMessage(null)
    try {
      const horse = await ensurePatient()
      const toSave: Data =
        status === 'DRAFT' || !data.patientSnapshot ? { ...data, patientSnapshot: snapshotOf(horse) } : data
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
        : await createEvaluation(horse.id, input, kind)
      const text = nextStatus === 'COMPLETED' ? 'Evaluation completed and saved.' : 'Draft saved.'
      setStatus(saved.status)
      setSavedId(saved.id)
      if (createPdf) {
        navigate(`/app/evaluations/${saved.id}/report`, { state: { print: true } })
      } else if (!savedId) {
        navigate(`/app/evaluations/${saved.id}`, { replace: true, state: { message: text } })
      } else {
        setMessage({ kind: 'ok', text })
      }
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to save' })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) return <p className="text-slate-500">Loading evaluation…</p>
  if (loadError) {
    return (
      <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        {loadError}
      </p>
    )
  }

  const snapshot = data.patientSnapshot
  const semen = kind === 'SEMEN' ? (data as SemenData) : null
  const embryo = kind === 'EMBRYO' ? (data as EmbryoData) : null

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to={patientId ? `/app/patients/${patientId}` : '/app/treatments'}
            className="text-sm font-semibold text-teal-700 hover:underline"
          >
            ← {patient ? patient.name : 'Treatment plans'}
          </Link>
          <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-teal-700">Evaluations</p>
          <h1 className="text-3xl font-bold text-slate-950">{labels.title}</h1>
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

      <Section id="section-1" number={1} title={kind === 'SEMEN' ? 'Stallion and collection' : 'Mare and recipient'} defaultOpen>
        {savedId ? (
          snapshot && (
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              {(
                [
                  [horseWord, snapshot.name],
                  ['Owner', snapshot.owner],
                  ['Hacienda / Finca', snapshot.farm],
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
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              {kind === 'SEMEN' ? 'Stallion (padrillo)' : 'Donor mare (yegua)'}
            </p>
            <PatientPicker value={choice} onChange={setChoice} />
          </div>
        )}
        <Grid>
          <Field label={kind === 'SEMEN' ? 'Collection date' : 'Date'}>
            <input
              type="date"
              aria-label={kind === 'SEMEN' ? 'Collection date' : 'Date'}
              value={examinedOn}
              onChange={(event) => setExaminedOn(event.target.value)}
              disabled={disabled}
              className={inputStyles}
            />
          </Field>
          {semen && (
            <Field label="Collection time">
              <input
                type="time"
                aria-label="Collection time"
                value={semen.collectionTime}
                onChange={(event) => edit((d: SemenData) => void (d.collectionTime = event.target.value))}
                disabled={disabled}
                className={inputStyles}
              />
            </Field>
          )}
          {embryo && (
            <Field label="Time">
              <input
                type="time"
                aria-label="Time"
                value={embryo.time}
                onChange={(event) => edit((d: EmbryoData) => void (d.time = event.target.value))}
                disabled={disabled}
                className={inputStyles}
              />
            </Field>
          )}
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
          {semen && (
            <>
              <Field label="Collected by">
                <Text
                  label="Collected by"
                  value={semen.collectedBy}
                  placeholder="e.g. Dr. Omar Jiménez"
                  onChange={(value) => edit((d: SemenData) => void (d.collectedBy = value))}
                  disabled={disabled}
                />
              </Field>
              <Field label="Stud farm (criadero)">
                <Text
                  label="Stud farm"
                  value={semen.farm}
                  onChange={(value) => edit((d: SemenData) => void (d.farm = value))}
                  disabled={disabled}
                />
              </Field>
            </>
          )}
        </Grid>
        {embryo && (
          <Field label="Recipient mare (receptora)">
            <HorsePicker
              label="Recipient mare"
              value={embryo.recipient}
              patients={patients.filter((item) => item.sex !== 'MALE' && item.id !== patientId)}
              onChange={(recipient) => edit((d: EmbryoData) => void (d.recipient = recipient))}
              disabled={disabled}
            />
          </Field>
        )}
      </Section>

      {semen && <SemenFields data={semen} edit={edit} patients={patients} disabled={disabled} />}
      {embryo && <EmbryoFields data={embryo} edit={edit} disabled={disabled} />}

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
            onClick={() => void save('DRAFT')}
            disabled={isSaving}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {status === 'COMPLETED' ? 'Reopen as draft' : 'Save draft'}
          </button>
          <button
            type="button"
            onClick={() => void save('COMPLETED')}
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
